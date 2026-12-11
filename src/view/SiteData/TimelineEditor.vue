<template>
    <div class="sd-board">
        <aside class="sd-pane sd-list">
            <div class="sd-list-head">
                <div class="sd-list-mode">
                    <button type="button" :class="['sd-btn', {primary: listMode === 'items'}]" @click="listMode = 'items'">
                        项目 {{ items.length }}
                    </button>
                    <button type="button" :class="['sd-btn', {primary: listMode === 'categories'}]" @click="listMode = 'categories'">
                        分类 {{ categories.length }}
                    </button>
                </div>
                <div class="sd-list-actions">
                    <template v-if="listMode === 'items'">
                        <button type="button" class="sd-btn" title="回到顶部" @click="scrollListTop">到顶</button>
                        <button
                            type="button"
                            class="sd-btn"
                            :title="sortDesc ? '按开始时间正序' : '按开始时间倒序'"
                            @click="toggleSortByStart"
                        >{{ sortDesc ? '时间↓' : '时间↑' }}</button>
                        <button type="button" class="sd-btn primary" @click="addItem">添加</button>
                    </template>
                    <button v-else type="button" class="sd-btn primary" @click="addCategory">添加</button>
                </div>
            </div>

            <template v-if="listMode === 'items'">
                <div class="sd-form sd-search-wrap">
                    <input v-model.trim="keyword" type="text" placeholder="搜索">
                    <span
                        class="sd-search-clear"
                        v-show="keyword.length > 0"
                        title="清空"
                        @mousedown.prevent="keyword = ''"
                    >✕</span>
                </div>
                <draggable ref="listBodyRef" class="sd-list-body" :list="items" item-key="__uid" handle=".sd-handle" @end="emitItems">
                    <template #item="{ element: row, index }">
                        <div
                            v-show="match(row)"
                            :class="['sd-item', {active: index === activeIndex}]"
                            @click="activeIndex = index"
                        >
                            <span class="sd-handle">⠿</span>
                            <div class="sd-item-main">
                                <div class="sd-item-title">
                                    <span v-if="row.fav" class="sd-fav-mark" title="特别喜欢">♥</span>
                                    {{ row.title || '未命名' }}
                                </div>
                                <div class="sd-item-sub">{{ categoriesLabel(row) }} · {{ row.start || '—' }}{{ row.end ? ` → ${row.end}` : ' → 至今' }}</div>
                            </div>
                            <SdIconBtn kind="copy" title="复制到列表" :on-light="index === activeIndex" @click="duplicateAt(index)"/>
                            <SdIconBtn kind="delete" danger :on-light="index === activeIndex" @click="askRemoveItem($event, index)"/>
                        </div>
                    </template>
                </draggable>
            </template>

            <draggable v-else class="sd-list-body" :list="categories" item-key="__uid" handle=".sd-handle" @end="emitCategories">
                <template #item="{ element: cat, index }">
                    <div
                        :class="['sd-item', 'sd-cat-item', {active: index === activeCatIndex}]"
                        :style="index === activeCatIndex ? { background: cat.color || '#999' } : undefined"
                        @click="activeCatIndex = index"
                    >
                        <span class="sd-handle">⠿</span>
                        <span class="sd-cat-dot" :style="`background:${index === activeCatIndex ? '#fff' : (cat.color || '#999')}`"/>
                        <div class="sd-item-main">
                            <div class="sd-item-title">{{ cat.title || '未命名' }}</div>
                            <div class="sd-item-sub">{{ cat.key }}</div>
                        </div>
                        <SdIconBtn kind="delete" danger :on-dark="index === activeCatIndex" @click="askRemoveCategory($event, index)"/>
                    </div>
                </template>
            </draggable>
        </aside>

        <!-- 项目详情 -->
        <section class="sd-pane sd-detail" v-if="listMode === 'items' && item">
            <div class="sd-toolbar">
                <label :class="['sd-flag', {on: item.fav}]">
                    <input v-model="item.fav" type="checkbox" @change="emitItems"> ♥ 特别喜欢
                </label>
            </div>
            <div class="sd-form">
                <div>
                    <label>标题</label>
                    <textarea v-model="item.title" rows="2" @change="emitItems"/>
                </div>
                <div>
                    <label>描述</label>
                    <textarea v-model="item.description" rows="2" @change="emitItems"/>
                </div>
                <div>
                    <label>链接</label>
                    <textarea v-model="item.link" rows="2" @change="emitItems"/>
                </div>
                <div>
                    <label>分类（可多选）</label>
                    <div class="sd-flags">
                        <label
                            v-for="cat in categories"
                            :key="cat.key"
                            :class="['sd-flag', 'sd-cat-flag', {on: hasCategory(item, cat.key)}]"
                            :style="hasCategory(item, cat.key)
                                ? { background: cat.color, borderColor: cat.color, color: '#fff' }
                                : undefined"
                        >
                            <input
                                type="checkbox"
                                :checked="hasCategory(item, cat.key)"
                                @change="toggleCategory(item, cat.key, ($event.target as HTMLInputElement).checked)"
                            >
                            <span
                                class="sd-cat-dot sm"
                                :style="`background:${hasCategory(item, cat.key) ? '#fff' : cat.color}`"
                            />
                            {{ cat.title }}
                        </label>
                    </div>
                    <div class="sd-hint" v-if="!categories.length">请先在左侧「分类」中添加分类</div>
                </div>
                <div>
                    <label>Stars</label>
                    <StarRating v-model="item.stars" clearable @change="emitItems"/>
                </div>
                <div class="sd-form-row">
                    <div>
                        <label>开始 YYYY-MM</label>
                        <input v-model="item.start" type="text" placeholder="2020-10" @change="emitItems">
                    </div>
                    <div>
                        <label>结束 YYYY-MM</label>
                        <input v-model="item.end" type="text" placeholder="空=进行中" @change="emitItems">
                    </div>
                </div>
            </div>
        </section>

        <!-- 分类详情 -->
        <section class="sd-pane sd-detail" v-else-if="listMode === 'categories' && category">
            <div class="sd-form">
                <div>
                    <label>显示名称</label>
                    <input v-model="category.title" type="text" @change="onCategoryTitleChange">
                </div>
                <div>
                    <label>Key（存进项目数据）</label>
                    <input v-model="category.key" type="text" @change="onCategoryKeyChange">
                </div>
                <div>
                    <label>颜色</label>
                    <div class="sd-color-row">
                        <input v-model="category.color" type="color" class="sd-color-picker" @change="emitCategories">
                        <input v-model="category.color" type="text" @change="emitCategories">
                    </div>
                </div>
            </div>
        </section>

        <section class="sd-pane sd-detail sd-empty" v-else>
            {{ listMode === 'items' ? '点「添加」写入一个项目' : '点「添加」创建一个分类' }}
        </section>

        <ConfirmNearToast
            v-model="confirmShow"
            :title="confirmTitle"
            :x="confirmPos.x"
            :y="confirmPos.y"
            @confirm="doPendingRemove"
        />
    </div>
</template>

<script lang="ts" setup>
import {computed, ref, watch} from 'vue'
import draggable from 'vuedraggable'
import ConfirmNearToast from '@/view/SiteData/ConfirmNearToast.vue'
import SdIconBtn from '@/view/SiteData/SdIconBtn.vue'
import StarRating from '@/view/SiteData/StarRating.vue'
import {
    categoriesOf,
    createEmptyTimelineCategory,
    createEmptyTimelineItem,
    nextUid,
    TimelineCategoryEntity,
    TimelineCategoryKey,
    TimelineItemEntity,
} from '@/view/SiteData/siteData.ts'

const props = defineProps<{
    items: Array<TimelineItemEntity>
    categories: Array<TimelineCategoryEntity>
}>()

const emit = defineEmits<{
    'update:items': [value: Array<TimelineItemEntity>]
    'update:categories': [value: Array<TimelineCategoryEntity>]
}>()

const listMode = ref<'items' | 'categories'>('items')
const activeIndex = ref(0)
const activeCatIndex = ref(0)
const keyword = ref('')
const listBodyRef = ref<{ $el?: HTMLElement } | HTMLElement | null>(null)
const sortDesc = ref(true)

const item = computed(() => props.items[activeIndex.value] || null)
const category = computed(() => props.categories[activeCatIndex.value] || null)

const confirmShow = ref(false)
const confirmTitle = ref('确认删除')
const confirmPos = ref({x: 0, y: 0})
const pendingRemove = ref<{type: 'item' | 'category', index: number} | null>(null)
const keyEditBackup = ref('')

watch(() => props.items.length, (len) => {
    if (activeIndex.value >= len) activeIndex.value = Math.max(0, len - 1)
})
watch(() => props.categories.length, (len) => {
    if (activeCatIndex.value >= len) activeCatIndex.value = Math.max(0, len - 1)
})
watch(activeCatIndex, () => {
    keyEditBackup.value = category.value?.key || ''
})

function emitItems() {
    emit('update:items', props.items)
}
function emitCategories() {
    emit('update:categories', props.categories)
}

function scrollListTop() {
    const raw = listBodyRef.value
    const el = (raw && '$el' in raw ? raw.$el : raw) as HTMLElement | null
    if (el) el.scrollTop = 0
}

function categoryTitle(key: string) {
    return props.categories.find(cat => cat.key === key)?.title || key
}

function categoriesLabel(row: TimelineItemEntity) {
    const list = categoriesOf(row)
    if (!list.length) return '未分类'
    return list.map(categoryTitle).join(' · ')
}

function hasCategory(row: TimelineItemEntity, key: TimelineCategoryKey) {
    return categoriesOf(row).includes(key)
}

function toggleCategory(row: TimelineItemEntity, key: TimelineCategoryKey, on: boolean) {
    const set = new Set(categoriesOf(row))
    if (on) set.add(key)
    else set.delete(key)
    const fallback = props.categories[0]?.key || key
    row.categories = set.size ? Array.from(set) : [fallback]
    row.category = undefined
    emitItems()
}

function match(row: TimelineItemEntity) {
    if (!keyword.value) return true
    const q = keyword.value.toLowerCase()
    const catText = categoriesOf(row).map(categoryTitle).join(' ')
    return [row.title, row.description, row.link, catText]
        .some(text => String(text || '').toLowerCase().includes(q))
}

function addItem() {
    const fallback = props.categories[0]?.key || 'web'
    props.items.unshift(createEmptyTimelineItem(fallback))
    activeIndex.value = 0
    emitItems()
}

function addCategory() {
    props.categories.push(createEmptyTimelineCategory())
    activeCatIndex.value = props.categories.length - 1
    emitCategories()
}

function toggleSortByStart() {
    sortDesc.value = !sortDesc.value
    const current = props.items[activeIndex.value]
    const dir = sortDesc.value ? -1 : 1
    props.items.sort((a, b) => {
        const as = a.start || ''
        const bs = b.start || ''
        if (as === bs) return 0
        return as < bs ? -dir : dir
    })
    if (current) {
        const next = props.items.indexOf(current)
        if (next >= 0) activeIndex.value = next
    }
    emitItems()
}

function duplicateAt(index: number) {
    const row = props.items[index]
    if (!row) return
    const copy: TimelineItemEntity = {
        ...JSON.parse(JSON.stringify(row)),
        __uid: nextUid(),
        title: row.title ? `${row.title} 副本` : '未命名 副本',
    }
    props.items.splice(index + 1, 0, copy)
    activeIndex.value = index + 1
    emitItems()
}

function onCategoryTitleChange() {
    emitCategories()
}

// 修改 key 时同步项目里引用的旧 key
function onCategoryKeyChange() {
    const cat = category.value
    if (!cat) return
    const oldKey = keyEditBackup.value
    const newKey = (cat.key || '').trim()
    if (!newKey) {
        cat.key = oldKey
        return
    }
    if (oldKey && oldKey !== newKey) {
        const dup = props.categories.some((c, i) => i !== activeCatIndex.value && c.key === newKey)
        if (dup) {
            cat.key = oldKey
            return
        }
        props.items.forEach(row => {
            row.categories = categoriesOf(row).map(k => k === oldKey ? newKey : k)
        })
        emitItems()
    }
    keyEditBackup.value = newKey
    cat.key = newKey
    emitCategories()
}

function askRemoveItem(event: MouseEvent, index: number) {
    const row = props.items[index]
    if (!row) return
    pendingRemove.value = {type: 'item', index}
    confirmTitle.value = '确认删除'
    confirmPos.value = {x: event.clientX, y: event.clientY}
    confirmShow.value = true
}

function askRemoveCategory(event: MouseEvent, index: number) {
    const cat = props.categories[index]
    if (!cat) return
    pendingRemove.value = {type: 'category', index}
    confirmTitle.value = '确认删除'
    confirmPos.value = {x: event.clientX, y: event.clientY}
    confirmShow.value = true
}

function doPendingRemove() {
    const pending = pendingRemove.value
    pendingRemove.value = null
    if (!pending) return
    if (pending.type === 'item') {
        props.items.splice(pending.index, 1)
        if (activeIndex.value >= props.items.length) {
            activeIndex.value = Math.max(0, props.items.length - 1)
        } else if (pending.index < activeIndex.value) {
            activeIndex.value -= 1
        }
        emitItems()
        return
    }
    const removed = props.categories[pending.index]
    props.categories.splice(pending.index, 1)
    if (removed) {
        const fallback = props.categories[0]?.key
        props.items.forEach(row => {
            const next = categoriesOf(row).filter(k => k !== removed.key)
            row.categories = next.length ? next : (fallback ? [fallback] : [])
        })
        emitItems()
    }
    if (activeCatIndex.value >= props.categories.length) {
        activeCatIndex.value = Math.max(0, props.categories.length - 1)
    } else if (pending.index < activeCatIndex.value) {
        activeCatIndex.value -= 1
    }
    emitCategories()
}
</script>

<style lang="scss" scoped>
@use "../../scss/plugin" as *;

.sd-list-mode{
  display: flex;
  gap: 4px;
  .sd-btn.primary{
    background: $bg-main;
    color: white;
    border-color: $bg-main;
  }
}
.sd-cat-dot{
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  &.sm{
    display: inline-block;
    width: 8px;
    height: 8px;
    margin-right: 4px;
    vertical-align: 1px;
  }
}
// 分类列表选中：背景用类别色，文字白色
.sd-cat-item.active{
  .sd-item-title,
  .sd-item-sub,
  .sd-handle{
    color: white;
  }
}
// 详情里分类开关选中时覆盖默认主色
.sd-cat-flag.on{
  color: white;
}
.sd-color-row{
  display: grid;
  grid-template-columns: 44px 1fr;
  gap: 8px;
  align-items: center;
}
.sd-color-picker{
  width: 44px;
  height: 32px;
  padding: 2px;
  border: 1px solid $color-border;
  border-radius: $radius;
  background: white;
  cursor: pointer;
}
.sd-hint{
  margin-top: 6px;
  font-size: $fz-small;
  color: $text-label;
}

@media (prefers-color-scheme: dark) {
  .sd-color-picker{
    background: $dark-bg-dark;
    border: 1px solid $dark-border-active;
  }
  .sd-hint{ color: $dark-text-subtitle; }
  .sd-list-mode .sd-btn:not(.primary){
    background: $dark-bg-dark;
    border: 1px solid $dark-border-active;
    color: $dark-text-title;
  }
}
</style>
