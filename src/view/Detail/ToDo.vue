<template>
    <div class="todo-list">
        <draggable 
            v-model="todoListShow"
            item-key="id"
            @end="onDragEnd"
            :disabled="!isEditable || editingItemId !== null"
            :delay="500"
            :delay-on-touch-only="true"
            :touch-start-threshold="10"
        >
            <template #item="{ element: item }">
                <div :class="['todo-list-item', {done: item.isDone, editing: isItemEditing(item)}]">
                    <div class="checkbox-wrapper">
                        <div :class="['checkbox', {checked: item.isDone}]"
                             :style="{'--todo-color': statisticStore.categoryObjectMap.get('todo')?.color}"
                             @click="toggleDoneStatus(item)">
                        </div>
                    </div>
                    <div
                        class="content-wrapper"
                        @dblclick="handleContentDblClick(item)"
                        @mousedown="handleEditMouseDown(item, $event)"
                        @focusout="handleEditFocusOut(item, $event)"
                    >
                        <template v-if="isItemEditing(item)">
                            <div
                                contenteditable="true"
                                @input="handleContentChange(item, $event)"
                                @compositionend="markCompositionJustEnded"
                                @keydown.enter="handleContentEnter"
                                :ref="(el) => setContentRef(el as HTMLDivElement, item.id)"
                                data-placeholder="待办内容"
                                class="content">
                            </div>
                            <div
                                contenteditable="true"
                                @input="handleNoteChange(item, $event)"
                                @compositionend="markCompositionJustEnded"
                                @keydown.enter="handleContentEnter"
                                :ref="(el) => setNoteRef(el as HTMLDivElement, item.id)"
                                data-placeholder="备注（可选）"
                                class="note">
                            </div>
                        </template>
                        <template v-else>
                            <div class="content">{{ getDisplayContent(item.content) }}</div>
                            <div v-if="item.note" class="note">{{ getDisplayContent(item.note) }}</div>
                        </template>
                    </div>
                    <div v-if="isEditable" class="item-actions">
                        <TabIcon
                            size="small"
                            :icon="actionIcon('待办-复制')"
                            title="复制"
                            @mousedown.prevent
                            @click="copyTodo(item)"
                        />
                        <TabIcon
                            size="small"
                            :icon="actionIcon(isItemEditing(item) ? '待办-确定' : '待办-编辑')"
                            :title="isItemEditing(item) ? '完成' : '编辑'"
                            @mousedown.prevent
                            @click="toggleItemEdit(item)"
                        />
                        <TabIcon
                            size="small"
                            :icon="actionIcon('待办-删除')"
                            title="删除"
                            @mousedown.prevent
                            @click="deleteTodo(item.id)"
                        />
                        <TabIcon
                            class="todo-sort-handle"
                            size="small"
                            :icon="actionIcon('待办-排序')"
                            title="拖动排序"
                        />
                    </div>
                </div>
            </template>
        </draggable>

        <!-- 点击列表底部空白区域后，才显示添加输入框 -->
        <div
            v-if="isEditable && !isAddRowVisible"
            class="todo-add-trigger"
            @click="showAddRow"
        />

        <div v-if="isEditable && isAddRowVisible" class="todo-add-row">
            <div class="checkbox-wrapper">
                <div class="checkbox add-checkbox"></div>
            </div>
            <!-- 与编辑态一致，用 contenteditable 支持长文本自动换行 -->
            <div
                ref="addInputRef"
                contenteditable="true"
                class="add-input"
                data-placeholder="添加待办事项，回车确认"
                @input="handleAddInput"
                @compositionend="markCompositionJustEnded"
                @keydown.enter="handleAddEnter"
                @keydown.esc.prevent="hideAddRow"
                @blur="handleAddInputBlur"
            ></div>
            <div class="item-actions">
                <TabIcon size="small" :icon="actionIcon('待办-确定')" title="添加" @mousedown.prevent @click="submitNewTodo"/>
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import diaryApi from "@/api/diaryApi.ts"
import {onBeforeUnmount, onMounted, ref, watch, nextTick, computed} from "vue";
import {EntityDiaryForm, DiarySubmitEntity} from "@/view/DiaryList/Diary.ts";
import {dateFormatter, popMessage, temperatureProcessCTS} from "@/utility.ts";
import {useProjectStore} from "@/pinia/useProjectStore.ts";
import draggable from 'vuedraggable';
import { TodoEntity } from '@/entity/Todo';
import { useStatisticStore } from '@/pinia/useStatisticStore.ts';
import TabIcon from "@/components/TabIcon.vue";

const projectStore = useProjectStore();
const statisticStore = useStatisticStore();



const props = withDefaults(defineProps<{
    readonly: boolean,  // 是否只能读，不能编辑
    diary: EntityDiaryForm,
    hasHideAllCompletedTodoItems?: boolean // 是否隐藏所有已完成事项
}>(), {
    hasHideAllCompletedTodoItems: false,
})

const todoList= ref<Array<TodoEntity>>([])
const lastId = ref(0) // 最后一个修改后的 id，用于将最后一个标记的 todoItem 移到列表最后
const contentElements = new Map<number, HTMLDivElement>()
const noteElements = new Map<number, HTMLDivElement>()
const editingItemId = ref<number | null>(null)
const isAddRowVisible = ref(false)
const newTodoContent = ref('')
const addInputRef = ref<HTMLDivElement>()

const isEditable = computed(() => !props.readonly && !projectStore.isHideContent)

// 浅色底用黑色图标，暗黑模式用白色图标
type TodoActionIcon = '待办-复制' | '待办-编辑' | '待办-删除' | '待办-排序' | '待办-确定'
function actionIcon(name: TodoActionIcon) {
    return projectStore.isDarkMode ? name : `黑色-${name}`
}

function isItemEditing(item: TodoEntity) {
    return isEditable.value && editingItemId.value === item.id
}

onMounted(()=>{
    window.onkeydown = event => {
        // CTRL + S 保存
        if ((event.ctrlKey || event.metaKey) && event.key === 's') {
            event.preventDefault()
            saveDiary(true)
        }
    }
})

onBeforeUnmount(() => {
    // 离开待办详情时摘掉全局快捷键，避免其它页误触发保存
    window.onkeydown = null
})

const todoListShow = computed({
    get: () => {
        if (props.hasHideAllCompletedTodoItems){
            return todoList.value.filter(item => !item.isDone)
        }
        return todoList.value
    },
    set: (newList: TodoEntity[]) => {
        // Hide completed mode: drag only reorders visible unfinished items.
        if (props.hasHideAllCompletedTodoItems){
            const finished = todoList.value.filter(item => item.isDone)
            todoList.value = newList.concat(finished)
            return
        }
        todoList.value = newList
    }
})

watch(
    () => [props.diary.id, props.diary.content],
    ([id, content], prev) => {
        if (content === toDiaryString(todoList.value) && id === prev?.[0]) {
            return
        }
        processContent(props.diary)
    },
    { immediate: true }
)


// Update display when hide content setting changes
watch(() => projectStore.isHideContent, () => {
    editingItemId.value = null
    hideAddRow()
})

function toggleDoneStatus(todoItem: TodoEntity){
    if (!props.readonly){
        if (editingItemId.value === todoItem.id) {
            finishEdit(todoItem)
        }
        if (todoItem.isDone){
            lastId.value = lastId.value + 1
            todoItem.id = lastId.value
        }
        todoItem.isDone = !todoItem.isDone


        todoList.value = todoList.value.filter(item => item.id !== todoItem.id)  // 先删除，再添加

        // 拆分 标记 | 未标记的，并通过 id 排序，实现类似 iPhone todoList 的效果
        let unfinished = todoList.value
            .filter(item => !item.isDone)
            .sort((a, b) => a.id - b.id)
        let finished = todoList.value
            .filter(item => item.isDone)
            .sort((a,b) => a.id - b.id)

        if (todoItem.isDone){
            finished.unshift(todoItem)
        } else {
            unfinished.unshift(todoItem)
        }
        todoList.value = unfinished.concat(finished)
        saveDiary()
    }
}
// 将日记内容转换成 TODOS
function processContent(diary: EntityDiaryForm){
    if (!diary.content){
        todoList.value = []
        lastId.value = 0
        editingItemId.value = null
        hideAddRow()
        return
    }
    let todoStringList = diary.content.split('\n')
    todoList.value = todoStringList
        .filter(item => /^[\-=]/.test(item)) // 只保留开头是 - | = 的
        .map((item, index) => {
            let isDone = item.substring(0, 1) === '='
            let content = item.substring(2).split('#') //
            return {
                id: index,
                isDone: isDone,
                content: content[0].trim(),
                note: content[1]? content[1].trim(): ''
            }
        })
    const todoDone = todoList.value.filter(item => item.isDone)
    const todoUndone = todoList.value.filter(item => !item.isDone)
    todoList.value = todoUndone.concat(todoDone)
    lastId.value = todoList.value.length
    editingItemId.value = null
    hideAddRow()
}
function toDiaryString(todoList: TodoEntity[]){
    let finalString = ''
    if (todoList.length > 0){
        todoList.forEach(item => {
            let prefix = item.isDone ? '= ':'- '
            let note = item.note? ` #${item.note}`:''
            finalString = finalString.concat(`${prefix}${item.content}${note}\n`)
        })
    }
    return finalString
}
function saveDiary(isShowNotification?: boolean){
    const content = toDiaryString(todoList.value)
    props.diary.content = content
    let requestData: DiarySubmitEntity = {
        id: props.diary.id,
        title: props.diary.title,
        content,
        category: props.diary.category,
        temperature: temperatureProcessCTS(props.diary.temperature),
        temperature_outside: temperatureProcessCTS(props.diary.temperature_outside),
        weather: props.diary.weather,
        is_public: props.diary.is_public ? 1 : 0,
        is_markdown: props.diary.is_markdown ? 1 : 0,
        date: dateFormatter(new Date(props.diary.date)),
    }
    diaryApi
        .modify(requestData)
        .then(res => {
            if (isShowNotification){
                popMessage('success', res.message, ()=>{}, 1)
            }
            // 同步列表项内容，刷新待办数量（day）与预览
            projectStore.listOperation = {
                type: 'change',
                diary: {
                    id: props.diary.id,
                    title: props.diary.title,
                    content,
                    category: props.diary.category,
                    temperature: props.diary.temperature,
                    temperature_outside: props.diary.temperature_outside,
                    weather: props.diary.weather,
                    is_public: props.diary.is_public,
                    is_markdown: props.diary.is_markdown,
                    date: props.diary.date,
                },
                id: props.diary.id,
            }
        })
        .catch(err => {
            popMessage('danger', err.message, ()=>{},1)
        })
}

function deleteTodo(id: number){
    if (!isEditable.value) return
    if (editingItemId.value === id) {
        editingItemId.value = null
    }
    todoList.value = todoList.value.filter(item => item.id !== id)
    saveDiary()
}

// 一键清除全部已完成事项
function clearCompletedTodos(){
    if (!isEditable.value) return
    const hasCompleted = todoList.value.some(item => item.isDone)
    if (!hasCompleted) return
    // 若正在编辑已完成项，先退出编辑态
    if (editingItemId.value !== null) {
        const editing = todoList.value.find(t => t.id === editingItemId.value)
        if (editing?.isDone) {
            editingItemId.value = null
        }
    }
    todoList.value = todoList.value.filter(item => !item.isDone)
    saveDiary()
    popMessage('success', '已删除全部已完成事项', null, 1)
}

defineExpose({ clearCompletedTodos })

function hideAddRow() {
    isAddRowVisible.value = false
    newTodoContent.value = ''
}

// 点击列表底部空白区域，显示添加输入框
function showAddRow() {
    if (!isEditable.value) return
    if (editingItemId.value !== null) {
        const prev = todoList.value.find(t => t.id === editingItemId.value)
        if (prev) finishEdit(prev)
    }
    isAddRowVisible.value = true
    nextTick(() => addInputRef.value?.focus())
}

// 同步新增输入内容
function handleAddInput(ev: Event) {
    newTodoContent.value = (ev.target as HTMLDivElement).textContent || ''
}

function handleAddInputBlur() {
    window.setTimeout(() => {
        if (!newTodoContent.value.trim()) {
            hideAddRow()
        }
    }, 120)
}

/** 输入法确认上屏的 Enter 与业务 Enter 同为 keydown，需跳过组合态 */
let compositionJustEnded = false

function markCompositionJustEnded() {
    compositionJustEnded = true
    window.setTimeout(() => {
        compositionJustEnded = false
    }, 0)
}

function handleAddEnter(ev: KeyboardEvent) {
    // 组合中：交给输入法；刚上屏的 Enter：只挡换行，不当作新增
    if (ev.isComposing || ev.keyCode === 229) return
    if (compositionJustEnded) {
        compositionJustEnded = false
        ev.preventDefault()
        return
    }
    ev.preventDefault()
    submitNewTodo()
}

function submitNewTodo(){
    const content = (addInputRef.value?.textContent || newTodoContent.value).trim()
    if (!content || !isEditable.value) return
    lastId.value = lastId.value + 1
    const newItem: TodoEntity = {
        id: lastId.value,
        isDone: false,
        content,
        note: '',
    }
    const unfinished = todoList.value.filter(item => !item.isDone)
    const finished = todoList.value.filter(item => item.isDone)
    todoList.value = unfinished.concat(newItem, finished)
    newTodoContent.value = ''
    if (addInputRef.value) addInputRef.value.textContent = ''
    saveDiary()
    nextTick(() => addInputRef.value?.focus())
}

// 复制当前待办行内容
async function copyTodo(item: TodoEntity) {
    let text = item.content
    if (isItemEditing(item)) {
        const el = contentElements.get(item.id)
        if (el) text = el.textContent || ''
    }
    text = text.trim()
    if (!text) return
    try {
        if (window.isSecureContext && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text)
        } else {
            const textarea = document.createElement('textarea')
            textarea.value = text
            textarea.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0'
            document.body.appendChild(textarea)
            textarea.focus()
            textarea.select()
            document.execCommand('copy')
            document.body.removeChild(textarea)
        }
        popMessage('success', '已复制到 剪贴板', null, 1)
    } catch {
        popMessage('danger', '复制失败', null, 1)
    }
}

function handleContentDblClick(item: TodoEntity) {
    if (!isEditable.value || isItemEditing(item)) return
    toggleItemEdit(item)
}

function toggleItemEdit(item: TodoEntity){
    hideAddRow()
    if (editingItemId.value === item.id) {
        finishEdit(item)
        return
    }
    if (editingItemId.value !== null) {
        const prev = todoList.value.find(t => t.id === editingItemId.value)
        if (prev) finishEdit(prev)
    }
    editingItemId.value = item.id
    nextTick(() => {
        nextTick(() => {
            contentElements.get(item.id)?.focus()
        })
    })
}

function finishEdit(item: TodoEntity) {
    const contentEl = contentElements.get(item.id)
    const noteEl = noteElements.get(item.id)
    if (contentEl) {
        const text = (contentEl.textContent || '').trim()
        if (!text) {
            editingItemId.value = null
            deleteTodo(item.id)
            return
        }
        item.content = text
    }
    if (noteEl) {
        item.note = (noteEl.textContent || '').trim()
    }
    editingItemId.value = null
    saveDiary()
}

let editFocusGuard = false

function handleEditMouseDown(item: TodoEntity, ev: MouseEvent) {
    if (!isItemEditing(item)) return
    const wrapper = ev.currentTarget as HTMLElement
    if (!wrapper.contains(ev.target as Node)) return
    editFocusGuard = true
    window.setTimeout(() => { editFocusGuard = false }, 200)
}

function handleEditFocusOut(todoItem: TodoEntity, ev: FocusEvent) {
    if (editingItemId.value !== todoItem.id) return

    const wrapper = ev.currentTarget as HTMLElement
    const relatedTarget = ev.relatedTarget as Node | null
    if (relatedTarget && wrapper.contains(relatedTarget)) {
        return
    }

    window.setTimeout(() => {
        if (editFocusGuard) return
        if (editingItemId.value !== todoItem.id) return
        if (wrapper.contains(document.activeElement)) return
        finishEdit(todoItem)
    }, 0)
}

function handleContentEnter(ev: KeyboardEvent){
    if (ev.isComposing || ev.keyCode === 229) return
    if (compositionJustEnded) {
        compositionJustEnded = false
        ev.preventDefault()
        return
    }
    ev.preventDefault()
    ;(ev.target as HTMLDivElement).blur()
}

/**
 * Save and restore cursor position for contenteditable
 */
function saveCursorPosition(element: HTMLDivElement): number {
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) return 0
    
    const range = selection.getRangeAt(0)
    const preCaretRange = range.cloneRange()
    preCaretRange.selectNodeContents(element)
    preCaretRange.setEnd(range.endContainer, range.endOffset)
    return preCaretRange.toString().length
}

function restoreCursorPosition(element: HTMLDivElement, position: number) {
    const selection = window.getSelection()
    if (!selection) return
    
    const range = document.createRange()
    let currentPos = 0
    let nodeStack: Node[] = [element]
    let node: Node | undefined
    let foundStart = false
    
    while (!foundStart && (node = nodeStack.pop())) {
        if (node.nodeType === Node.TEXT_NODE) {
            const nodeLength = node.textContent?.length || 0
            if (currentPos + nodeLength >= position) {
                range.setStart(node, position - currentPos)
                range.setEnd(node, position - currentPos)
                foundStart = true
            } else {
                currentPos += nodeLength
            }
        } else {
            let i = node.childNodes.length
            while (i--) {
                nodeStack.push(node.childNodes[i] as Node)
            }
        }
    }
    
    if (foundStart) {
        selection.removeAllRanges()
        selection.addRange(range)
    }
}

function setContentRef(el: HTMLDivElement | null, id: number) {
    if (el) {
        contentElements.set(id, el)
        updateContentElement(el, id)
    }
}

function setNoteRef(el: HTMLDivElement | null, id: number) {
    if (el) {
        noteElements.set(id, el)
        updateNoteElement(el, id)
    }
}

function updateContentElement(el: HTMLDivElement, id: number) {
    const item = todoList.value.find(t => t.id === id)
    if (item && el.textContent !== item.content) {
        el.textContent = item.content
    }
}

function updateNoteElement(el: HTMLDivElement, id: number) {
    const item = todoList.value.find(t => t.id === id)
    const noteText = item?.note || ''
    if (item && el.textContent !== noteText) {
        el.textContent = noteText
    }
}

function getDisplayContent(content: string): string {
    return projectStore.isHideContent ? content.replace(/[^，。 \n]/g, '*') : content
}

/**
 * 实时修改 to-do 内容
 * @param todoItem
 * @param ev
 */
function handleContentChange(todoItem: TodoEntity, ev: Event){
    const element = ev.target as HTMLDivElement
    const cursorPos = saveCursorPosition(element)
    todoItem.content = element.textContent || ''
    
    // Restore cursor position after Vue updates
    nextTick(() => {
        restoreCursorPosition(element, cursorPos)
    })
}

function handleNoteChange(todoItem: TodoEntity, ev: Event){
    const element = ev.target as HTMLDivElement
    const cursorPos = saveCursorPosition(element)
    todoItem.note = element.textContent || ''
    
    // Restore cursor position after Vue updates
    nextTick(() => {
        restoreCursorPosition(element, cursorPos)
    })
}

function onDragEnd() {
    // Update IDs to maintain order
    todoList.value.forEach((item, index) => {
        item.id = index;
    });
    saveDiary();
}

</script>

<style lang="scss">
@use "todo" as *;
</style>
