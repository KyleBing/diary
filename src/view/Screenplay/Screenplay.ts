// 剧本状态，空字符串表示未设置
export type ScreenplayStatus = '' | '构思' | '大纲' | '初稿' | '修改' | '定稿'

export const SCREENPLAY_STATUS_LIST: Exclude<ScreenplayStatus, ''>[] = ['构思', '大纲', '初稿', '修改', '定稿']

// 类型输入框的常用候选
export const SCREENPLAY_GENRE_LIST = [
    '剧情', '喜剧', '爱情', '悬疑', '犯罪', '惊悚', '恐怖', '科幻', '奇幻', '动作',
    '家庭', '青春', '历史', '战争', '纪录', '动画', '短剧', '微电影', '网剧', '舞台剧', '话剧',
]

// 列表项（不含正文）
export interface ScreenplayEntity {
    id: number
    title: string
    author: string
    genre: string
    status: ScreenplayStatus
    logline: string
    word_count: number
    scene_count: number
    date_create: string
    date_modify: string
}

// 详情
export interface ScreenplayDetailEntity extends ScreenplayEntity {
    synopsis: string
    contact: string
    content: string
}

// 新增 / 修改提交的字段
export interface ScreenplayForm {
    id?: number
    title: string
    author: string
    genre: string
    status: ScreenplayStatus
    logline: string
    synopsis: string
    contact: string
    content: string
    word_count: number
    scene_count: number
}

// 剧本信息弹窗编辑的字段
export type ScreenplayInfo = Pick<ScreenplayForm, 'title' | 'author' | 'genre' | 'status' | 'logline' | 'synopsis' | 'contact'>

// 排版标题页、梗概页用到的信息
export interface ScreenplayPagesMeta {
    title: string
    author: string
    genre: string
    logline: string
    synopsis: string
    contact: string
    dateModify?: string
}

// 预览 / 打印选项
export interface ScreenplayViewOptions {
    sceneNumbers: boolean   // 显示场次编号
    notes: boolean          // 显示备注、分幕、梗概等写作辅助内容
    titlePage: boolean      // 标题页
    synopsisPage: boolean   // 梗概页
    castPage: boolean       // 人物表
}

export const DEFAULT_VIEW_OPTIONS: ScreenplayViewOptions = {
    sceneNumbers: true,
    notes: false,
    titlePage: true,
    synopsisPage: true,
    castPage: false,
}

const VIEW_OPTIONS_KEY = 'screenplay-view-options'

// 读取本地保存的预览选项
export function loadViewOptions(): ScreenplayViewOptions {
    try {
        const raw = localStorage.getItem(VIEW_OPTIONS_KEY)
        if (raw) {
            return {...DEFAULT_VIEW_OPTIONS, ...JSON.parse(raw)}
        }
    } catch (e) {
        // 本地数据损坏时用默认值
    }
    return {...DEFAULT_VIEW_OPTIONS}
}

// 保存预览选项
export function saveViewOptions(options: ScreenplayViewOptions) {
    localStorage.setItem(VIEW_OPTIONS_KEY, JSON.stringify(options))
}

export function emptyScreenplayForm(): ScreenplayForm {
    return {
        title: '未命名剧本',
        author: '',
        genre: '',
        status: '构思',
        logline: '',
        synopsis: '',
        contact: '',
        content: '',
        word_count: 0,
        scene_count: 0,
    }
}

// 新建剧本时的示例正文，同时演示常用写法
export const SCREENPLAY_TEMPLATE = `# 第一幕

= 用一句话写下这一幕发生了什么

内景 咖啡馆 - 日

午后的阳光斜照进来。林夏坐在靠窗的位置，面前的咖啡已经凉了。

门铃响起，陈默推门而入，四下张望。

陈默：（迟疑）你……等很久了吗？

林夏：
（没有抬头）
三年。

陈默愣住。[[这里可以加一个特写]]

切至：

外景 街道 - 夜

雨夜。霓虹灯在积水里晃动。
`

// 本地草稿：防止断网 / 误关页面丢稿
export interface ScreenplayDraft {
    form: ScreenplayForm
    savedAt: number
}

function draftKey(id?: number) {
    return `screenplay-draft-${id || 'new'}`
}

export function loadDraft(id?: number): ScreenplayDraft | null {
    try {
        const raw = localStorage.getItem(draftKey(id))
        return raw ? JSON.parse(raw) as ScreenplayDraft : null
    } catch (e) {
        return null
    }
}

export function saveDraft(form: ScreenplayForm) {
    try {
        localStorage.setItem(draftKey(form.id), JSON.stringify({form, savedAt: Date.now()}))
    } catch (e) {
        // 超出本地存储上限时忽略，服务端保存不受影响
    }
}

export function removeDraft(id?: number) {
    localStorage.removeItem(draftKey(id))
}

// 下载文本文件
export function downloadTextFile(fileName: string, content: string) {
    const blob = new Blob([content], {type: 'text/plain;charset=utf-8'})
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// 文件名中去掉非法字符
export function safeFileName(name: string) {
    return (name || '剧本').replace(/[\\/:*?"<>|]/g, '_').trim() || '剧本'
}
