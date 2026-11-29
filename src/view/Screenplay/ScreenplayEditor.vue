<template>
    <PageHeader :title="form.title || '未命名剧本'" :subtitle="saveStatusText">
        <div class="sp-header-actions">
            <div class="sp-mode-switch">
                <div :class="['sp-mode-item', {active: mode === 'write'}]" @click="setMode('write')">写作</div>
                <div v-if="!isMobile" :class="['sp-mode-item', {active: mode === 'split'}]" @click="setMode('split')">分屏</div>
                <div :class="['sp-mode-item', {active: mode === 'preview'}]" @click="setMode('preview')">预览</div>
            </div>
            <TabIcon icon="编辑" title="剧本信息" @click="isInfoShowed = true"/>
            <div class="sp-more-wrap">
                <TabIcon icon="其它" title="更多" @click="isMoreShowed = !isMoreShowed"/>
                <div class="sp-more-menu" v-if="isMoreShowed" @click="isMoreShowed = false">
                    <div class="sp-more-item" @click="openRead">阅读模式</div>
                    <div class="sp-more-item" @click="printScreenplay">打印 / 导出 PDF</div>
                    <div class="sp-more-item" @click="exportFile('fountain')">导出 Fountain</div>
                    <div class="sp-more-item" @click="exportFile('txt')">导出 TXT</div>
                    <div class="sp-more-item" @click="refImportInput?.click()">导入文件…</div>
                    <div class="sp-more-item" @click="toggleFullscreen">{{ isFullscreen ? '退出全屏' : '全屏写作' }}</div>
                </div>
            </div>
            <TabIcon :icon="saveIcon" title="保存（⌘S / Ctrl+S）" @click="save(true)"/>
        </div>
    </PageHeader>
    <input ref="refImportInput" class="sp-hidden-input" type="file" accept=".fountain,.txt,.spmd,text/plain" @change="onImportFile">

    <div v-if="isLoading" class="sp-editor-loading" :style="{height: `${projectStore.insets.heightPanel}px`}">
        <Loading :loading="true"/>
    </div>
    <div v-else :class="['sp-editor-layout', `mode-${mode}`, {mobile: isMobile}]" :style="{height: `${projectStore.insets.heightPanel}px`}">
        <!-- 侧边栏 -->
        <aside class="sp-sidebar" v-if="isSidebarShowed && mode !== 'preview'">
            <ScreenplaySidebar :stats="stats"
                               :page-count="pageCount"
                               :current-scene-line="currentSceneLine"
                               @jump="onSidebarJump"
                               @insert-character="insertCharacter"
                               @next-character="jumpToNextDialogue"
                               @rename-character="renameCharacter"/>
        </aside>
        <div class="sp-sidebar-mask" v-if="isMobile && isSidebarShowed && mode !== 'preview'" @click="isSidebarShowed = false"></div>

        <!-- 写作区 -->
        <section class="sp-write-pane" v-show="mode !== 'preview'">
            <div class="sp-toolbar">
                <div :class="['sp-tool-btn', 'sidebar-toggle', {active: isSidebarShowed}]"
                     title="大纲 / 角色 / 统计"
                     @click="isSidebarShowed = !isSidebarShowed">☰</div>
                <div class="sp-tool-divider"></div>
                <div class="sp-tool-btn"
                     v-for="btn in ELEMENT_BUTTONS" :key="btn.type"
                     :title="`${btn.title}（${ALT}${btn.key}）`"
                     @mousedown.prevent="applyElement(btn.type)">{{ btn.label }}</div>
            </div>

            <!-- 补全提示 -->
            <div class="sp-suggest-bar" v-if="suggestion">
                <template v-if="suggestion.items.length > 0">
                    <span class="sp-suggest-label">{{ SUGGEST_LABEL[suggestion.kind] }}</span>
                    <span v-for="(item, index) in suggestion.items" :key="item"
                          :class="['sp-suggest-item', {first: index === 0}]"
                          @mousedown.prevent="acceptSuggestion(item)">{{ item }}</span>
                    <span class="sp-suggest-hint">Tab 选第一个 · Esc 关闭</span>
                </template>
                <span class="sp-suggest-hint" v-else>{{ suggestion.hint }}</span>
            </div>

            <div class="sp-editor-scroll" ref="refEditorScroll" @mousedown.self="focusEnd">
                <div class="sp-editor-inner">
                    <pre class="sp-editor-mirror" ref="refMirror" aria-hidden="true" v-html="highlightHtml"></pre>
                    <textarea ref="refTextarea"
                              class="sp-editor-textarea"
                              v-model="form.content"
                              spellcheck="false"
                              autocapitalize="off"
                              autocomplete="off"
                              placeholder="从「内景 地点 - 日」开始写第一场……"
                              @keydown="onKeydown"
                              @input="onInput"
                              @focus="updateCaret"></textarea>
                </div>
            </div>

            <div class="sp-statusbar">
                <span class="sp-status-type">{{ LINE_TYPE_LABEL[caretLineType] }}</span>
                <span v-if="currentScene">第 {{ currentScene.number }} 场 · {{ currentScene.location || currentScene.heading }}</span>
                <span class="sp-status-spacer"></span>
                <span>{{ stats.words }} 字</span>
                <span>{{ stats.scenes.length }} 场</span>
                <span>{{ pageCount }} 页</span>
                <span>约 {{ pageCount }} 分钟</span>
            </div>
        </section>

        <!-- 预览区 -->
        <section class="sp-preview-pane" v-show="mode !== 'write'">
            <div class="sp-preview-toolbar">
                <span v-for="item in VIEW_OPTION_ITEMS" :key="item.key"
                      :class="['sp-check', {active: viewOptions[item.key]}]"
                      @click="viewOptions[item.key] = !viewOptions[item.key]">{{ item.label }}</span>
            </div>
            <ScreenplayPages ref="refPages"
                             class="sp-preview-pages"
                             :parsed="previewParsed"
                             :stats="stats"
                             :meta="pagesMeta"
                             :options="viewOptions"
                             :active-line="mode === 'split' ? caretLine : -1"
                             :scrollable="true"
                             :interactive="mode === 'split'"
                             @jump="jumpToLine"/>
        </section>
    </div>

    <ScreenplayInfoDialog :show="isInfoShowed" :info="form" @close="isInfoShowed = false" @submit="onInfoSubmit"/>
</template>

<script lang="ts" setup>
import {computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch} from "vue";
import {onBeforeRouteLeave, useRoute, useRouter} from "vue-router";
import PageHeader from "@/framework/pageHeader/PageHeader.vue";
import TabIcon from "@/components/TabIcon.vue";
import Loading from "@/components/Loading.vue";
import screenplayApi from "@/api/screenplayApi.ts";
import {popMessage} from "@/utility.ts";
import {useProjectStore} from "@/pinia/useProjectStore.ts";
import ScreenplayPages from "@/view/Screenplay/ScreenplayPages.vue";
import ScreenplaySidebar from "@/view/Screenplay/ScreenplaySidebar.vue";
import ScreenplayInfoDialog from "@/view/Screenplay/ScreenplayInfoDialog.vue";
import {
    downloadTextFile,
    emptyScreenplayForm,
    loadDraft,
    loadViewOptions,
    removeDraft,
    safeFileName,
    saveDraft,
    saveViewOptions,
    SCREENPLAY_TEMPLATE,
    ScreenplayDetailEntity,
    ScreenplayForm,
    ScreenplayInfo,
    ScreenplayPagesMeta,
    ScreenplayViewOptions,
} from "@/view/Screenplay/Screenplay.ts";
import {
    analyzeScreenplay,
    buildBlocks,
    highlightSource,
    isColonDialogue,
    isSceneHeading,
    isTransition,
    paginate,
    parseFountainFile,
    parseScreenplay,
    SPElementType,
    SPLineType,
    SPParseResult,
    toFountain,
} from "@/view/Screenplay/screenplayParser.ts";

const route = useRoute()
const router = useRouter()
const projectStore = useProjectStore()

const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
const ALT = isMac ? '⌥' : 'Alt+'

type EditorMode = 'write' | 'split' | 'preview'
type ToolElement = SPElementType

const ELEMENT_BUTTONS: { type: ToolElement, label: string, key: string, title: string }[] = [
    {type: 'scene', label: '场景', key: '1', title: '场景标题，再点一次切换内景/外景'},
    {type: 'action', label: '动作', key: '2', title: '动作描述'},
    {type: 'character', label: '对白', key: '3', title: '角色对白：角色名：台词'},
    {type: 'parenthetical', label: '括号', key: '4', title: '表演提示（低声）'},
    {type: 'transition', label: '转场', key: '5', title: '转场：切至'},
    {type: 'note', label: '备注', key: '6', title: '写作备注，打印时隐藏'},
    {type: 'section', label: '分幕', key: '7', title: '分幕 / 段落，只出现在大纲'},
    {type: 'synopsis', label: '梗概', key: '8', title: '本场梗概，只出现在大纲'},
    {type: 'centered', label: '居中', key: '9', title: '居中文字，如：剧终'},
    {type: 'page_break', label: '分页', key: '0', title: '强制分页'},
]

const LINE_TYPE_LABEL: Record<SPLineType, string> = {
    scene: '场景', action: '动作', character: '对白', parenthetical: '括号', dialogue: '台词',
    transition: '转场', centered: '居中', lyric: '歌词', section: '分幕', synopsis: '梗概',
    note: '备注', page_break: '分页', blank: '空行', boneyard: '注释',
}

const VIEW_OPTION_ITEMS: { key: keyof ScreenplayViewOptions, label: string }[] = [
    {key: 'sceneNumbers', label: '场次号'},
    {key: 'notes', label: '备注大纲'},
    {key: 'titlePage', label: '标题页'},
    {key: 'synopsisPage', label: '梗概页'},
    {key: 'castPage', label: '人物表'},
]

const SCENE_TIMES = ['日', '夜', '晨', '黄昏', '傍晚', '清晨', '深夜', '连续']

const isMobile = computed(() => projectStore.isInMobileMode)
const isLoading = ref(false)
const form = ref<ScreenplayForm>(emptyScreenplayForm())
const dateModify = ref('')
const mode = ref<EditorMode>((localStorage.getItem('screenplay-editor-mode') as EditorMode) || 'split')
const isSidebarShowed = ref(!projectStore.isInMobileMode && localStorage.getItem('screenplay-sidebar') !== '0')
const isInfoShowed = ref(false)
const isMoreShowed = ref(false)
const isFullscreen = ref(false)
const viewOptions = ref<ScreenplayViewOptions>(loadViewOptions())

const refTextarea = ref<HTMLTextAreaElement>()
const refMirror = ref<HTMLPreElement>()
const refEditorScroll = ref<HTMLDivElement>()
const refPages = ref<InstanceType<typeof ScreenplayPages>>()
const refImportInput = ref<HTMLInputElement>()

if (isMobile.value && mode.value === 'split') mode.value = 'write'

function setMode(value: EditorMode) {
    mode.value = value
    localStorage.setItem('screenplay-editor-mode', value)
    if (value !== 'write') {
        flushPreview()
        nextTick(() => refPages.value?.scrollToLine(caretLine.value))
    }
}
watch(isSidebarShowed, value => localStorage.setItem('screenplay-sidebar', value ? '1' : '0'))
watch(viewOptions, value => saveViewOptions(value), {deep: true})


/* ---------------- 解析与统计 ---------------- */

// 即时解析：编辑器着色用
const parsed = computed(() => parseScreenplay(form.value.content))
const highlightHtml = computed(() => highlightSource(parsed.value))

// 延迟解析结果：预览与统计用，避免大剧本每次按键都重排
const previewParsed = shallowRef<SPParseResult>(parsed.value)
let previewTimer = 0
watch(parsed, value => {
    clearTimeout(previewTimer)
    previewTimer = window.setTimeout(() => previewParsed.value = value, 250)
})
function flushPreview() {
    clearTimeout(previewTimer)
    previewParsed.value = parsed.value
}

const stats = computed(() => analyzeScreenplay(previewParsed.value))
// 页数按不含备注的正文估算
const pageCount = computed(() => {
    if (!previewParsed.value.elements.length) return 0
    return paginate(buildBlocks(previewParsed.value.elements, false)).length
})

const pagesMeta = computed<ScreenplayPagesMeta>(() => ({
    title: form.value.title,
    author: form.value.author,
    genre: form.value.genre,
    logline: form.value.logline,
    synopsis: form.value.synopsis,
    contact: form.value.contact,
    dateModify: dateModify.value,
}))


/* ---------------- 光标 ---------------- */

const caretPos = ref(0)
const caretLine = ref(0)

function updateCaret() {
    const ta = refTextarea.value
    if (!ta) return
    caretPos.value = ta.selectionStart
    let line = 0
    const content = form.value.content
    for (let i = 0; i < caretPos.value && i < content.length; i++) {
        if (content.charCodeAt(i) === 10) line++
    }
    caretLine.value = line
}

// 鼠标拖选、方向键移动时同步光标位置
function onSelectionChange() {
    if (document.activeElement === refTextarea.value) updateCaret()
}

const caretLineType = computed<SPLineType>(() => parsed.value.lineInfo[caretLine.value]?.type || 'blank')

// 光标所在场景
const currentScene = computed(() => {
    let result = null
    for (const scene of stats.value.scenes) {
        if (scene.line <= caretLine.value) result = scene
        else break
    }
    return result
})
const currentSceneLine = computed(() => currentScene.value?.line ?? -1)

// 分屏时预览跟随光标
let syncTimer = 0
watch(caretLine, line => {
    if (mode.value !== 'split') return
    clearTimeout(syncTimer)
    syncTimer = window.setTimeout(() => refPages.value?.scrollToLine(line, true), 300)
})

// 光标所在行的起止位置
function lineRange(pos: number) {
    const content = form.value.content
    const start = content.lastIndexOf('\n', pos - 1) + 1
    let end = content.indexOf('\n', pos)
    if (end === -1) end = content.length
    return {start, end, text: content.slice(start, end)}
}

// 某一行的起始位置
function lineStartOffset(line: number) {
    const content = form.value.content
    let pos = 0
    for (let i = 0; i < line; i++) {
        const next = content.indexOf('\n', pos)
        if (next === -1) return content.length
        pos = next + 1
    }
    return pos
}

// 让光标所在行保持在可视区域内
function ensureCaretVisible() {
    nextTick(() => {
        const scroll = refEditorScroll.value
        const lineEl = refMirror.value?.children[caretLine.value] as HTMLElement | undefined
        if (!scroll || !lineEl) return
        const rect = lineEl.getBoundingClientRect()
        const box = scroll.getBoundingClientRect()
        if (rect.bottom > box.bottom - 40) {
            scroll.scrollTop += rect.bottom - box.bottom + 80
        } else if (rect.top < box.top + 10) {
            scroll.scrollTop -= box.top - rect.top + 40
        }
    })
}

// 跳到指定行：选中行首并滚动到上方三分之一处
function jumpToLine(line: number) {
    if (mode.value === 'preview') setMode('split')
    nextTick(() => {
        const ta = refTextarea.value
        if (!ta) return
        const pos = lineStartOffset(line)
        ta.focus({preventScroll: true})
        ta.setSelectionRange(pos, pos)
        updateCaret()
        const scroll = refEditorScroll.value
        const lineEl = refMirror.value?.children[line] as HTMLElement | undefined
        if (scroll && lineEl) {
            scroll.scrollTo({top: Math.max(0, lineEl.offsetTop - scroll.clientHeight / 3), behavior: 'smooth'})
        }
    })
}

function onSidebarJump(line: number) {
    jumpToLine(line)
    if (isMobile.value) isSidebarShowed.value = false
}

// 点击编辑区空白处，光标移到末尾
function focusEnd() {
    const ta = refTextarea.value
    if (!ta) return
    ta.focus()
    ta.setSelectionRange(ta.value.length, ta.value.length)
    updateCaret()
}


/* ---------------- 文本修改 ---------------- */

// 替换文本并保留浏览器撤销记录
function replaceRange(start: number, end: number, text: string, selStart?: number, selEnd?: number) {
    const ta = refTextarea.value
    if (!ta) return
    ta.focus({preventScroll: true})
    ta.setSelectionRange(start, end)
    let ok = false
    try {
        ok = text ? document.execCommand('insertText', false, text) : document.execCommand('delete')
    } catch (e) {
        ok = false
    }
    if (!ok) {
        ta.setRangeText(text, start, end, 'end')
        form.value.content = ta.value
    }
    const caret = selStart ?? start + text.length
    ta.setSelectionRange(caret, selEnd ?? caret)
    updateCaret()
    ensureCaretVisible()
}

// 去掉行首行尾的元素标记
function stripMarkers(text: string) {
    let result = text.trim()
    result = result.replace(/^\[\[(.*)\]\]$/, '$1')
    result = result.replace(/^>(.*)<$/, '$1')
    result = result.replace(/^(#{1,6}\s*|[@>!~=]|\.(?!\.))/, '')
    result = result.replace(/^[（(](.*)[）)]$/, '$1')
    return result.trim()
}

// 强制显示角色补全的行（工具栏「对白」或空行按 Tab）
const forceCharacterLine = ref(-1)
// 按 Esc 关闭补全的行
const dismissedLine = ref(-1)
watch(caretLine, line => {
    if (line !== dismissedLine.value) dismissedLine.value = -1
    if (line !== forceCharacterLine.value) forceCharacterLine.value = -1
})

/** 把光标所在行转换为指定元素 */
function applyElement(type: ToolElement) {
    const ta = refTextarea.value
    if (!ta) return
    const {start, end, text} = lineRange(ta.selectionStart)
    const plain = stripMarkers(text)
    const content = form.value.content
    // 前一行有内容时，场景和分幕前补一个空行
    const needBlankBefore = start > 0 && content.slice(0, start - 1).split('\n').pop()!.trim() !== ''

    switch (type) {
        case 'scene': {
            const prefix = needBlankBefore ? '\n' : ''
            if (!plain) {
                replaceRange(start, end, `${prefix}内景 `)
            } else if (isSceneHeading(text.trim())) {
                // 再点一次：内景 → 外景 → 内外景
                const cycled = text.trim().replace(/^(内外景|内景|外景)/, (m) => ({'内景': '外景', '外景': '内外景', '内外景': '内景'} as Record<string, string>)[m])
                replaceRange(start, end, cycled)
            } else {
                replaceRange(start, end, `${prefix}内景 ${plain}`)
            }
            break
        }
        case 'action': {
            const forced = isSceneHeading(plain) || isTransition(plain) || isColonDialogue(plain)
            replaceRange(start, end, forced ? `!${plain}` : plain)
            break
        }
        case 'character': {
            if (!plain) {
                forceCharacterLine.value = caretLine.value
                dismissedLine.value = -1
                ta.focus()
            } else if (!/[：:]/.test(plain)) {
                replaceRange(start, end, `${plain}：`)
            }
            break
        }
        case 'parenthetical':
            replaceRange(start, end, `（${plain}）`, start + 1 + plain.length)
            break
        case 'transition':
            if (!plain) replaceRange(start, end, '切至：')
            else replaceRange(start, end, isTransition(plain) ? plain : `>${plain}`)
            break
        case 'note':
            replaceRange(start, end, `[[${plain}]]`, start + 2 + plain.length)
            break
        case 'section':
            replaceRange(start, end, `${needBlankBefore ? '\n' : ''}# ${plain}`)
            break
        case 'synopsis':
            replaceRange(start, end, `= ${plain}`)
            break
        case 'centered':
            replaceRange(start, end, `>${plain}<`, start + 1 + plain.length)
            break
        case 'page_break':
            replaceRange(start, end, plain ? `${text}\n\n===\n\n` : '===\n\n')
            break
    }
}


/* ---------------- 补全 ---------------- */

interface Suggestion {
    kind: 'character' | 'location' | 'time'
    items: string[]
    start: number           // 被替换的起始位置，终点为光标
    build: (item: string) => string
    hint?: string
}

const SUGGEST_LABEL: Record<Suggestion['kind'], string> = {
    character: '角色',
    location: '地点',
    time: '时间',
}

const suggestion = computed<Suggestion | null>(() => {
    if (dismissedLine.value === caretLine.value) return null
    const ta = refTextarea.value
    if (!ta || ta.selectionStart !== ta.selectionEnd) return null
    const pos = caretPos.value
    const {start, end} = lineRange(pos)
    const content = form.value.content
    // 只在行尾补全
    if (content.slice(pos, end).trim()) return null
    const before = content.slice(start, pos)

    // 场景：地点、时间
    const scene = before.match(/^(?:\.(?!\.)|(?:内外景|外内景|内景|外景|INT\.|EXT\.)\s+)(.*)$/i)
    if (scene) {
        const rest = scene[1]
        const dash = rest.match(/^(.*?)\s*[-—–]\s*(\S*)$/)
        if (dash) {
            const partial = dash[2]
            const items = SCENE_TIMES.filter(item => item.startsWith(partial) && item !== partial)
            return items.length ? {kind: 'time', items, start: pos - partial.length, build: item => item} : null
        }
        const items = stats.value.locations
            .map(item => item.name)
            .filter(name => name.includes(rest) && name !== rest)
            .slice(0, 8)
        return items.length ? {kind: 'location', items, start: pos - rest.length, build: item => `${item} - `} : null
    }

    // 角色名
    if (/[：:]/.test(before)) return null
    const isForced = forceCharacterLine.value === caretLine.value
    const atStyle = before.trimStart().startsWith('@')
    const prefix = before.trim().replace(/^@/, '')
    if (!prefix && !isForced) return null
    if (prefix && (prefix.length > 12 || /[\s，。！？、,.!?（()）]/.test(prefix))) return null
    const names = stats.value.characters.map(item => item.name)
    const items = names.filter(name => name.startsWith(prefix)).slice(0, 8)
    if (!items.length) {
        return isForced
            ? {kind: 'character', items: [], start, build: item => item, hint: '输入角色名后按 Tab，自动加上「：」'}
            : null
    }
    // 已经完整输入且唯一匹配时不再打扰
    if (!isForced && items.length === 1 && items[0] === prefix) return null
    return {
        kind: 'character',
        items,
        start,
        build: name => atStyle ? `@${name}\n` : `${name}：`,
    }
})

function acceptSuggestion(item: string) {
    const current = suggestion.value
    if (!current) return
    replaceRange(current.start, caretPos.value, current.build(item))
    forceCharacterLine.value = -1
}

// Tab：补全 → 名字加冒号 → 空行打开角色补全
function handleTab(): boolean {
    const ta = refTextarea.value
    if (!ta) return false
    if (suggestion.value && suggestion.value.items.length > 0) {
        acceptSuggestion(suggestion.value.items[0])
        return true
    }
    const {end, text} = lineRange(ta.selectionStart)
    const trimmed = text.trim()
    if (!trimmed) {
        forceCharacterLine.value = caretLine.value
        dismissedLine.value = -1
        return true
    }
    const type = parsed.value.lineInfo[caretLine.value]?.type
    if (ta.selectionStart === end && type === 'action' && trimmed.length <= 12 && /^[^\s：:，。！？、,.!?（()）\[\]]+$/.test(trimmed)) {
        replaceRange(end, end, '：')
        return true
    }
    return true
}

function onKeydown(event: KeyboardEvent) {
    // 输入法组字过程中不处理
    if (event.isComposing || event.keyCode === 229) return
    const mod = event.metaKey || event.ctrlKey
    if (event.altKey && !mod && /^Digit\d$/.test(event.code)) {
        const btn = ELEMENT_BUTTONS.find(item => `Digit${item.key}` === event.code)
        if (btn) {
            event.preventDefault()
            applyElement(btn.type)
        }
        return
    }
    if (event.key === 'Escape' && suggestion.value) {
        event.preventDefault()
        dismissedLine.value = caretLine.value
        forceCharacterLine.value = -1
        return
    }
    if (event.key === 'Tab' && !event.shiftKey && !mod && !event.altKey) {
        if (handleTab()) event.preventDefault()
    }
}

function onInput() {
    updateCaret()
    ensureCaretVisible()
}


/* ---------------- 角色操作 ---------------- */

// 在光标处另起一行插入「角色：」
function insertCharacter(name: string) {
    const ta = refTextarea.value
    if (!ta) return
    if (isMobile.value) isSidebarShowed.value = false
    const {start, end, text} = lineRange(ta.selectionStart)
    if (!text.trim()) {
        replaceRange(start, end, `${name}：`)
    } else {
        replaceRange(end, end, `\n${name}：`)
    }
}

// 跳到该角色在光标之后的下一段台词，到末尾后从头开始
function jumpToNextDialogue(name: string) {
    const info = stats.value.characters.find(item => item.name === name)
    if (!info || !info.dialogueLines.length) return
    const next = info.dialogueLines.find(line => line > caretLine.value) ?? info.dialogueLines[0]
    jumpToLine(next)
}

// 全文改名：对白中的角色名，可选同时替换正文中所有出现的位置
function renameCharacter(name: string) {
    const newName = window.prompt(`把角色「${name}」改名为：`, name)?.trim()
    if (!newName || newName === name) return
    const replaceAll = window.confirm(`是否同时替换动作描述等正文中出现的「${name}」？\n确定：全部替换；取消：只替换对白中的角色名`)
    let content: string
    if (replaceAll) {
        content = form.value.content.split(name).join(newName)
    } else {
        const lines = parsed.value.lines.slice()
        parsed.value.lineInfo.forEach((info, index) => {
            if (info?.type !== 'character') return
            const line = lines[index]
            const offset = line.length - line.trimStart().length
            const body = line.slice(offset)
            if (body.startsWith(`@${name}`)) {
                lines[index] = line.slice(0, offset) + `@${newName}` + body.slice(name.length + 1)
            } else if (body.startsWith(name)) {
                lines[index] = line.slice(0, offset) + newName + body.slice(name.length)
            }
        })
        content = lines.join('\n')
    }
    replaceRange(0, form.value.content.length, content, 0)
    popMessage('success', `已改名为「${newName}」`)
}


/* ---------------- 加载与保存 ---------------- */

type SaveState = 'saved' | 'dirty' | 'saving' | 'error'
const saveState = ref<SaveState>('saved')
let lastSavedSnapshot = ''
let isSaving = false
let pendingSave = false
let autoSaveTimer = 0
let draftTimer = 0
let autoSavePausedUntil = 0

function snapshot(item: ScreenplayForm) {
    return JSON.stringify([item.title, item.author, item.genre, item.status, item.logline, item.synopsis, item.contact, item.content])
}

const saveStatusText = computed(() => {
    switch (saveState.value) {
        case 'saving': return '保存中…'
        case 'dirty': return '有未保存的修改'
        case 'error': return '保存失败，已存本地草稿'
        default: return form.value.id ? (dateModify.value ? `已保存 ${dateModify.value.slice(5, 16)}` : '已保存') : '新剧本'
    }
})
const saveIcon = computed(() => {
    if (saveState.value === 'saved') return '确定-已保存'
    if (saveState.value === 'dirty' || saveState.value === 'error') return '确定-已变化'
    return '确定'
})

// 内容变化：先写本地草稿，再延时自动保存到服务器
watch(form, value => {
    if (isLoading.value) return
    if (snapshot(value) === lastSavedSnapshot) return
    if (saveState.value !== 'saving') saveState.value = 'dirty'
    clearTimeout(draftTimer)
    draftTimer = window.setTimeout(() => saveDraft(form.value), 800)
    clearTimeout(autoSaveTimer)
    autoSaveTimer = window.setTimeout(() => {
        if (Date.now() >= autoSavePausedUntil) save(false)
    }, 3000)
}, {deep: true})

async function save(manual: boolean) {
    if (isSaving) {
        pendingSave = true
        return
    }
    if (!form.value.title.trim()) form.value.title = '未命名剧本'
    const snap = snapshot(form.value)
    if (snap === lastSavedSnapshot && form.value.id) {
        if (manual) popMessage('success', '已是最新')
        return
    }
    clearTimeout(autoSaveTimer)
    const current = analyzeScreenplay(parsed.value)
    const requestData: ScreenplayForm = {
        ...form.value,
        word_count: current.words,
        scene_count: current.scenes.length,
    }
    isSaving = true
    saveState.value = 'saving'
    try {
        const res = requestData.id ? await screenplayApi.modify(requestData) : await screenplayApi.add(requestData)
        const data = res.data as { id: number, date_modify?: string }
        if (!requestData.id) {
            form.value.id = data.id
            removeDraft()
            router.replace({name: 'ScreenplayEdit', params: {id: data.id}})
        }
        lastSavedSnapshot = snap
        dateModify.value = data.date_modify || dateModify.value
        autoSavePausedUntil = 0
        if (snapshot(form.value) === snap) {
            saveState.value = 'saved'
            removeDraft(form.value.id)
        } else {
            saveState.value = 'dirty'
            pendingSave = true
        }
        if (manual) popMessage('success', '已保存')
    } catch (e) {
        saveState.value = 'error'
        saveDraft(form.value)
        // 失败后暂停自动保存一段时间，避免反复弹错误
        autoSavePausedUntil = Date.now() + 30000
    } finally {
        isSaving = false
        if (pendingSave) {
            pendingSave = false
            clearTimeout(autoSaveTimer)
            autoSaveTimer = window.setTimeout(() => save(false), 1000)
        }
    }
}

function parseServerTime(value: string) {
    const time = new Date((value || '').replace(/-/g, '/')).getTime()
    return isNaN(time) ? 0 : time
}

function formatTime(time: number) {
    const date = new Date(time)
    return `${date.getMonth() + 1}月${date.getDate()}日 ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

async function load(idParam: unknown) {
    const id = Number(idParam) || 0
    if (!id) {
        const base = {...emptyScreenplayForm(), content: SCREENPLAY_TEMPLATE}
        const draft = loadDraft()
        if (draft && draft.form.content && window.confirm(`有一份未保存的新剧本「${draft.form.title}」（${formatTime(draft.savedAt)}），是否恢复？`)) {
            form.value = {...base, ...draft.form, id: undefined}
            lastSavedSnapshot = snapshot(base)
            saveState.value = 'dirty'
        } else {
            removeDraft()
            form.value = base
            lastSavedSnapshot = snapshot(base)
            saveState.value = 'saved'
            isInfoShowed.value = true
        }
        dateModify.value = ''
        afterLoad()
        return
    }
    isLoading.value = true
    try {
        const res = await screenplayApi.detail({id})
        const data = res.data as ScreenplayDetailEntity
        const serverForm: ScreenplayForm = {
            id: data.id,
            title: data.title || '',
            author: data.author || '',
            genre: data.genre || '',
            status: data.status || '',
            logline: data.logline || '',
            synopsis: data.synopsis || '',
            contact: data.contact || '',
            content: data.content || '',
            word_count: data.word_count || 0,
            scene_count: data.scene_count || 0,
        }
        form.value = serverForm
        lastSavedSnapshot = snapshot(serverForm)
        dateModify.value = data.date_modify || ''
        saveState.value = 'saved'
        // 本地草稿比服务器新：上次可能没保存成功
        const draft = loadDraft(id)
        if (draft && draft.savedAt > parseServerTime(data.date_modify) && snapshot(draft.form) !== lastSavedSnapshot) {
            if (window.confirm(`发现 ${formatTime(draft.savedAt)} 未同步到服务器的本地草稿，是否恢复？`)) {
                form.value = {...serverForm, ...draft.form, id}
                saveState.value = 'dirty'
            } else {
                removeDraft(id)
            }
        }
    } catch (e) {
        // 服务器取不到时尝试本地草稿
        const draft = loadDraft(id)
        if (draft) {
            form.value = {...draft.form, id}
            saveState.value = 'error'
            popMessage('warning', '服务器读取失败，已载入本地草稿', () => {}, 2)
        } else {
            router.replace({name: 'Screenplay'})
        }
    } finally {
        isLoading.value = false
        afterLoad()
    }
}

function afterLoad() {
    flushPreview()
    nextTick(() => {
        const ta = refTextarea.value
        if (!ta) return
        if (!isInfoShowed.value) ta.focus({preventScroll: true})
        ta.setSelectionRange(0, 0)
        updateCaret()
    })
}

// 保存后 replace 路由时 id 已一致，不重新加载
watch(() => route.params.id, id => {
    if (route.name !== 'ScreenplayEdit') return
    if ((Number(id) || 0) !== (form.value.id || 0)) load(id)
})

function onInfoSubmit(info: ScreenplayInfo) {
    Object.assign(form.value, info)
    isInfoShowed.value = false
    nextTick(() => refTextarea.value?.focus({preventScroll: true}))
}


/* ---------------- 导入导出与打印 ---------------- */

function exportFile(type: 'fountain' | 'txt') {
    const text = type === 'fountain'
        ? toFountain(form.value, form.value.content)
        : form.value.content
    downloadTextFile(`${safeFileName(form.value.title)}.${type}`, text)
}

function onImportFile(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    file.text().then(text => {
        const {meta, content} = parseFountainFile(text)
        if (form.value.content.trim() && !window.confirm(`导入「${file.name}」会替换当前正文，确定吗？（可用撤销恢复）`)) return
        const isUntitled = !form.value.title || form.value.title === '未命名剧本'
        if (meta.title && isUntitled) form.value.title = meta.title
        else if (isUntitled) form.value.title = file.name.replace(/\.[^.]+$/, '')
        if (meta.author && !form.value.author) form.value.author = meta.author
        if (meta.contact && !form.value.contact) form.value.contact = meta.contact
        if (meta.genre && !form.value.genre) form.value.genre = meta.genre
        if (meta.logline && !form.value.logline) form.value.logline = meta.logline
        replaceRange(0, form.value.content.length, content, 0)
        popMessage('success', '导入成功')
    })
}

function printScreenplay() {
    flushPreview()
    nextTick(() => refPages.value?.print(form.value.title || '剧本'))
}

async function openRead() {
    if (saveState.value !== 'saved' || !form.value.id) await save(false)
    if (form.value.id) router.push({name: 'ScreenplayRead', params: {id: form.value.id}})
}

function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.()
}
function onFullscreenChange() {
    isFullscreen.value = !!document.fullscreenElement
}


/* ---------------- 生命周期 ---------------- */

// 页面任意位置 ⌘S 保存
function onWindowKeydown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        save(true)
    }
}

function onBeforeUnload(event: BeforeUnloadEvent) {
    if (saveState.value === 'dirty' || saveState.value === 'saving' || saveState.value === 'error') {
        saveDraft(form.value)
        event.preventDefault()
        event.returnValue = ''
    }
}

// 点击空白处关闭「更多」菜单
function onDocumentClick(event: MouseEvent) {
    if (!(event.target as HTMLElement).closest('.sp-more-wrap')) isMoreShowed.value = false
}

onMounted(() => {
    load(route.params.id)
    document.addEventListener('selectionchange', onSelectionChange)
    document.addEventListener('fullscreenchange', onFullscreenChange)
    document.addEventListener('click', onDocumentClick)
    window.addEventListener('keydown', onWindowKeydown)
    window.addEventListener('beforeunload', onBeforeUnload)
})

onBeforeUnmount(() => {
    document.removeEventListener('selectionchange', onSelectionChange)
    document.removeEventListener('fullscreenchange', onFullscreenChange)
    document.removeEventListener('click', onDocumentClick)
    window.removeEventListener('keydown', onWindowKeydown)
    window.removeEventListener('beforeunload', onBeforeUnload)
    clearTimeout(autoSaveTimer)
    clearTimeout(draftTimer)
    clearTimeout(previewTimer)
    clearTimeout(syncTimer)
})

// 离开前尽量保存，失败时确认
onBeforeRouteLeave(async () => {
    // save 是异步的，用函数读取避免 TS 沿用 await 前的类型收窄
    const isSaved = () => saveState.value === 'saved'
    if (isSaved()) return true
    saveDraft(form.value)
    await save(false)
    if (isSaved()) return true
    return window.confirm('剧本还有未保存到服务器的修改（已存本地草稿），确定离开吗？')
})
</script>

<style lang="scss">
@use "screenplay-editor" as *;
</style>
