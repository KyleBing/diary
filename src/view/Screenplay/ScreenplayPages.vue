<template>
    <div ref="refViewport" :class="['sp-viewport', {scrollable, interactive}]">
        <div ref="refPages" class="sp-pages" :style="{zoom: scale}">
            <!-- 标题页 -->
            <div class="sp-page sp-title-page" v-if="options.titlePage">
                <div class="sp-title-main">
                    <div class="sp-title">{{ meta.title || '未命名剧本' }}</div>
                    <div class="sp-title-genre" v-if="meta.genre">（{{ meta.genre }}）</div>
                    <template v-if="meta.author">
                        <div class="sp-title-credit">编剧</div>
                        <div class="sp-title-author">{{ meta.author }}</div>
                    </template>
                </div>
                <div class="sp-title-footer">
                    <div class="sp-title-contact">{{ meta.contact }}</div>
                    <div class="sp-title-date">{{ draftDate }}</div>
                </div>
            </div>

            <!-- 梗概页 -->
            <div class="sp-page sp-extra-page" v-if="options.synopsisPage && (meta.logline || meta.synopsis)">
                <div class="sp-extra-title">故事梗概</div>
                <p class="sp-logline" v-if="meta.logline">{{ meta.logline }}</p>
                <p class="sp-synopsis-text" v-for="(para, index) in synopsisParagraphs" :key="index">{{ para }}</p>
            </div>

            <!-- 人物表 -->
            <div class="sp-page sp-extra-page" v-if="options.castPage && stats.characters.length > 0">
                <div class="sp-extra-title">人物表</div>
                <div class="sp-cast-list">
                    <div class="sp-cast-item" v-for="item in castList" :key="item.name">{{ item.name }}</div>
                </div>
            </div>

            <!-- 正文 -->
            <div class="sp-page" v-for="page in pages" :key="page.number">
                <div class="sp-page-number" v-if="page.number > 1">{{ page.number }}.</div>
                <template v-for="(item, index) in page.items" :key="index">
                    <div v-if="item.block.kind === 'element'"
                         :class="['sp-el', `sp-${item.block.el.type}`, `level-${item.block.el.level || 0}`,
                                  {gap: item.gap, active: item.block.line === activeBlockLine}]"
                         :data-line="item.block.line"
                         @click="onJump(item.block.line)">
                        <template v-if="item.block.el.type === 'scene'">
                            <span class="sp-scene-number left" v-if="options.sceneNumbers">{{ item.block.el.sceneNumber }}</span>
                            <span v-html="formatInline(item.block.el.text, options.notes)"></span>
                            <span class="sp-scene-number right" v-if="options.sceneNumbers">{{ item.block.el.sceneNumber }}</span>
                        </template>
                        <span v-else v-html="formatInline(item.block.el.text, options.notes) || '&nbsp;'"></span>
                    </div>
                    <div v-else
                         :class="['sp-dialogue-row', {dual: item.block.kind === 'dual', gap: item.gap, active: item.block.line === activeBlockLine}]"
                         :data-line="item.block.line">
                        <div class="sp-dialogue" v-for="(dialogue, dIndex) in dialoguesOf(item.block)" :key="dIndex">
                            <div class="sp-character" @click="onJump(dialogue.character.line)">
                                {{ dialogue.character.name }}<span class="sp-character-ext" v-if="dialogue.character.ext">{{ dialogue.character.ext }}</span>
                            </div>
                            <div v-for="(line, lIndex) in dialogue.items" :key="lIndex"
                                 :class="line.type === 'parenthetical' ? 'sp-parenthetical' : 'sp-dialogue-text'"
                                 @click="onJump(line.line)"
                                 v-html="formatInline(line.text, options.notes)"></div>
                        </div>
                    </div>
                </template>
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import {computed, nextTick, onBeforeUnmount, onMounted, ref} from "vue";
import {
    buildBlocks,
    formatInline,
    paginate,
    SPBlock,
    SPDialogueBlock,
    SPParseResult,
    SPStats,
} from "@/view/Screenplay/screenplayParser.ts";
import {ScreenplayPagesMeta, ScreenplayViewOptions} from "@/view/Screenplay/Screenplay.ts";

// A4 纸宽（px），与 SP_LAYOUT 对应
const PAGE_WIDTH = 794

const props = withDefaults(defineProps<{
    parsed: SPParseResult
    stats: SPStats
    meta: ScreenplayPagesMeta
    options: ScreenplayViewOptions
    activeLine?: number         // 编辑器光标所在行，-1 表示不高亮
    scrollable?: boolean        // 自身是否为滚动容器
    interactive?: boolean       // 点击元素跳转到源文本
}>(), {
    activeLine: -1,
    scrollable: false,
    interactive: false,
})

const emit = defineEmits<{
    jump: [line: number]
}>()

const refViewport = ref<HTMLDivElement>()
const refPages = ref<HTMLDivElement>()
const scale = ref(1)

// 分页结果
const pages = computed(() => paginate(buildBlocks(props.parsed.elements, props.options.notes)))

// 所有排版块的起始行，用于定位光标所在块
const blockLines = computed(() => {
    const lines: number[] = []
    pages.value.forEach(page => page.items.forEach(item => lines.push(item.block.line)))
    return lines
})

// 光标所在的排版块起始行
const activeBlockLine = computed(() => findBlockLine(props.activeLine))

function findBlockLine(line: number): number {
    if (line < 0) return -1
    let result = -1
    for (const blockLine of blockLines.value) {
        if (blockLine <= line) result = blockLine
        else break
    }
    return result
}

const draftDate = computed(() => {
    const date = props.meta.dateModify ? new Date(props.meta.dateModify.replace(/-/g, '/')) : new Date()
    return isNaN(date.getTime()) ? '' : `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`
})

const synopsisParagraphs = computed(() => (props.meta.synopsis || '').split(/\n+/).map(item => item.trim()).filter(Boolean))

// 人物表按出场顺序
const castList = computed(() => [...props.stats.characters].sort((a, b) => a.firstLine - b.firstLine))

function dialoguesOf(block: SPBlock): SPDialogueBlock[] {
    if (block.kind === 'dialogue') return [block.dialogue]
    if (block.kind === 'dual') return [block.left, block.right]
    return []
}

function onJump(line: number) {
    if (props.interactive) emit('jump', line)
}

// 页面宽度不足时整体缩放
let resizeObserver: ResizeObserver | null = null
function updateScale() {
    // 隐藏（display: none）时宽度为 0，保持原缩放
    if (!refViewport.value || refViewport.value.clientWidth === 0) return
    const padding = refViewport.value.clientWidth < 600 ? 16 : 48
    scale.value = Math.min(1, (refViewport.value.clientWidth - padding) / PAGE_WIDTH)
}
onMounted(() => {
    updateScale()
    resizeObserver = new ResizeObserver(updateScale)
    if (refViewport.value) resizeObserver.observe(refViewport.value)
})
onBeforeUnmount(() => resizeObserver?.disconnect())

// 滚动到源文本某行对应的排版块；onlyIfHidden 时仅在不可见时滚动
function scrollToLine(line: number, onlyIfHidden = false) {
    nextTick(() => {
        const blockLine = findBlockLine(line)
        if (blockLine < 0 || !refViewport.value) return
        const el = refViewport.value.querySelector(`[data-line="${blockLine}"]`) as HTMLElement | null
        if (!el || !refPages.value) return
        if (!props.scrollable) {
            el.scrollIntoView({block: 'center', behavior: 'smooth'})
            return
        }
        // zoom 内元素的 getBoundingClientRect 在各浏览器单位不一致，改用 offsetTop × 缩放
        const viewport = refViewport.value
        const paddingTop = parseFloat(getComputedStyle(viewport).paddingTop) || 0
        const top = paddingTop + localOffsetTop(el, refPages.value) * scale.value
        const bottom = top + el.offsetHeight * scale.value
        const isVisible = top >= viewport.scrollTop + 20 && bottom <= viewport.scrollTop + viewport.clientHeight - 20
        if (onlyIfHidden && isVisible) return
        viewport.scrollTo({top: Math.max(0, top - viewport.clientHeight / 3), behavior: 'smooth'})
    })
}

// 元素相对祖先的未缩放偏移
function localOffsetTop(el: HTMLElement, ancestor: HTMLElement): number {
    let top = 0
    let node: HTMLElement | null = el
    while (node && node !== ancestor) {
        top += node.offsetTop
        node = node.offsetParent as HTMLElement | null
    }
    return top
}

// 用隐藏 iframe 打印（可另存为 PDF），带上当前页面的全部样式
function print(title: string) {
    if (!refPages.value) return
    const iframe = document.createElement('iframe')
    iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
    document.body.appendChild(iframe)
    const doc = iframe.contentDocument
    if (!doc) return
    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(node => node.outerHTML)
        .join('\n') + '<style>@page{size:A4;margin:0;}</style>'
    doc.open()
    doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title.replace(/</g, '&lt;')}</title>${styles}</head>
        <body class="sp-print-body"><div class="sp-viewport">${refPages.value.outerHTML}</div></body></html>`)
    doc.close()
    const pagesEl = doc.querySelector('.sp-pages') as HTMLElement | null
    if (pagesEl) pagesEl.style.zoom = '1'
    let printed = false
    const doPrint = () => {
        if (printed) return
        printed = true
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
        setTimeout(() => iframe.remove(), 1000)
    }
    iframe.onload = () => setTimeout(doPrint, 200)
    // 样式均为内联时 onload 可能不触发
    setTimeout(doPrint, 1500)
}

defineExpose({scrollToLine, print, pages})
</script>

<style lang="scss">
@use "screenplay-page" as *;
</style>
