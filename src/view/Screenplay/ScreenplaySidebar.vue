<template>
    <div class="sp-sidebar-inner">
        <div class="sp-sidebar-tabs">
            <div v-for="tab in TABS" :key="tab.value"
                 :class="['sp-sidebar-tab', {active: activeTab === tab.value}]"
                 @click="activeTab = tab.value">{{ tab.label }}</div>
        </div>

        <!-- 大纲 -->
        <div class="sp-sidebar-body" v-if="activeTab === 'outline'">
            <div class="sp-outline-item"
                 v-for="item in stats.outline" :key="`${item.type}-${item.line}`"
                 :class="[`type-${item.type}`, {active: item.type === 'scene' && item.line === currentSceneLine}]"
                 :style="{paddingLeft: `${8 + (item.level - 1) * 12}px`}"
                 @click="emit('jump', item.line)">
                <span class="sp-outline-number" v-if="item.type === 'scene'">{{ item.sceneNumber }}</span>
                <span class="sp-outline-text">{{ item.text || '（空）' }}</span>
            </div>
            <div class="sp-sidebar-empty" v-if="stats.outline.length === 0">
                还没有场景<br>点工具栏的「场景」或输入「内景 地点 - 日」开始
            </div>
        </div>

        <!-- 角色 -->
        <div class="sp-sidebar-body" v-else-if="activeTab === 'characters'">
            <div class="sp-character-item" v-for="item in stats.characters" :key="item.name">
                <div class="sp-character-main" title="插入对白" @click="emit('insertCharacter', item.name)">
                    <div class="sp-character-name">{{ item.name }}</div>
                    <div class="sp-character-meta">{{ item.lines }} 段 · {{ item.words }} 字 · {{ item.scenes }} 场</div>
                </div>
                <div class="sp-character-actions">
                    <span class="sp-mini-btn" title="跳到下一段台词" @click="emit('nextCharacter', item.name)">下一处</span>
                    <span class="sp-mini-btn" title="全文改名" @click="emit('renameCharacter', item.name)">改名</span>
                </div>
            </div>
            <div class="sp-sidebar-empty" v-if="stats.characters.length === 0">
                还没有角色<br>输入「角色名：台词」即可自动识别
            </div>
        </div>

        <!-- 统计 -->
        <div class="sp-sidebar-body" v-else-if="activeTab === 'stats'">
            <div class="sp-stat-grid">
                <div class="sp-stat-cell"><div class="value">{{ stats.words }}</div><div class="label">字数</div></div>
                <div class="sp-stat-cell"><div class="value">{{ pageCount }}</div><div class="label">页数</div></div>
                <div class="sp-stat-cell"><div class="value">{{ stats.scenes.length }}</div><div class="label">场次</div></div>
                <div class="sp-stat-cell"><div class="value">{{ stats.characters.length }}</div><div class="label">角色</div></div>
                <div class="sp-stat-cell"><div class="value">≈{{ pageCount }}′</div><div class="label">预计时长</div></div>
                <div class="sp-stat-cell"><div class="value">{{ dialogueRatio }}%</div><div class="label">对白占比</div></div>
            </div>
            <div class="sp-stat-group" v-if="Object.keys(stats.intExtCount).length > 0">
                <div class="sp-stat-title">内外景</div>
                <div class="sp-stat-tags">
                    <span class="sp-stat-tag" v-for="(count, key) in stats.intExtCount" :key="key">{{ key }}景 {{ count }}</span>
                </div>
            </div>
            <div class="sp-stat-group" v-if="Object.keys(stats.timeCount).length > 0">
                <div class="sp-stat-title">时间</div>
                <div class="sp-stat-tags">
                    <span class="sp-stat-tag" v-for="(count, key) in stats.timeCount" :key="key">{{ key }} {{ count }}</span>
                </div>
            </div>
            <div class="sp-stat-group" v-if="stats.locations.length > 0">
                <div class="sp-stat-title">场景地点</div>
                <div class="sp-stat-row" v-for="item in stats.locations" :key="item.name">
                    <span>{{ item.name }}</span><span class="count">{{ item.count }}</span>
                </div>
            </div>
        </div>

        <!-- 语法速查 -->
        <div class="sp-sidebar-body sp-help" v-else>
            <div class="sp-help-row" v-for="item in HELP" :key="item.label">
                <div class="sp-help-label">{{ item.label }}</div>
                <code class="sp-help-code">{{ item.code }}</code>
            </div>
            <div class="sp-help-title">快捷键</div>
            <div class="sp-help-row" v-for="item in SHORTCUTS" :key="item.label">
                <div class="sp-help-label">{{ item.label }}</div>
                <code class="sp-help-code">{{ item.code }}</code>
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import {computed, ref} from "vue";
import {SPStats} from "@/view/Screenplay/screenplayParser.ts";

const props = defineProps<{
    stats: SPStats
    pageCount: number
    currentSceneLine: number
}>()

const emit = defineEmits<{
    jump: [line: number]
    insertCharacter: [name: string]
    nextCharacter: [name: string]
    renameCharacter: [name: string]
}>()

type TabValue = 'outline' | 'characters' | 'stats' | 'help'
const TABS: { label: string, value: TabValue }[] = [
    {label: '大纲', value: 'outline'},
    {label: '角色', value: 'characters'},
    {label: '统计', value: 'stats'},
    {label: '语法', value: 'help'},
]
const activeTab = ref<TabValue>('outline')

const isMac = /Mac|iPhone|iPad/.test(navigator.platform)
const ALT = isMac ? '⌥' : 'Alt+'
const MOD = isMac ? '⌘' : 'Ctrl+'

const HELP = [
    {label: '场景', code: '内景 咖啡馆 - 日'},
    {label: '场景', code: '日 外 街道 / .强制场景'},
    {label: '对白', code: '张三：台词'},
    {label: '带提示', code: '张三：（低声）台词'},
    {label: '多行对白', code: '张三：⏎ 第一句⏎ 第二句'},
    {label: '括号', code: '（停顿）'},
    {label: '画外音', code: '张三（画外音）：台词'},
    {label: '同时说', code: '李四^：台词'},
    {label: '转场', code: '切至：/ 淡出 / >强制'},
    {label: '居中', code: '>剧终<'},
    {label: '分幕', code: '# 第一幕'},
    {label: '梗概', code: '= 这一场的要点'},
    {label: '备注', code: '[[不会打印的备注]]'},
    {label: '分页', code: '==='},
    {label: '强制动作', code: '!画面：一片漆黑'},
    {label: '场次号', code: '内景 天台 - 夜 #12A#'},
    {label: '强调', code: '**粗体** *斜体* _下划线_'},
    {label: '注释掉', code: '/* 不显示的内容 */'},
]

const SHORTCUTS = [
    {label: '补全角色 / 地点', code: 'Tab'},
    {label: '名字后加冒号', code: 'Tab'},
    {label: '取消补全', code: 'Esc'},
    {label: '场景…分页', code: `${ALT}1 … ${ALT}0`},
    {label: '保存', code: `${MOD}S`},
]

// 对白字数占比
const dialogueRatio = computed(() => {
    if (!props.stats.words) return 0
    return Math.round(props.stats.dialogueWords / props.stats.words * 100)
})
</script>
