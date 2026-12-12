import {EntityDiaryFromServer} from "@/view/DiaryList/Diary.ts";

// 与首页 /me 消费端约定的日记标题（关键词）
export const SITE_DATA_KEYWORDS = {
    iconList: '首页-图标列表.json',
    movieShare: '首页-电影分享',
    musicVip: '网易云VIP会员分享.json',
    photos: '/me 个人照片 json 数据.json',
    timeline: '首页-时间轴.json',
} as const

export type SiteDataTabKey = keyof typeof SITE_DATA_KEYWORDS

export const SITE_DATA_TABS: Array<{ key: SiteDataTabKey, label: string }> = [
    {key: 'iconList', label: '图标列表'},
    {key: 'movieShare', label: '电影分享'},
    {key: 'musicVip', label: '网易云 VIP'},
    {key: 'photos', label: '个人照片'},
    {key: 'timeline', label: '时间轴'},
]

let uidSeed = 1
export function nextUid(): string {
    uidSeed += 1
    return `sd_${Date.now()}_${uidSeed}`
}

export interface IconItemEntity {
    __uid?: string
    noPadding: boolean
    isNew: boolean
    isBgBlack: boolean
    noRadius?: boolean
    pageLink: string
    icon: string // 七牛 key，不含域名
    name: string
}

export interface IconGroupEntity {
    __uid?: string
    title: string
    subtitle?: string
    icons: Array<IconItemEntity>
}

export interface MovieEntity {
    __uid?: string
    title: string
    titleEn?: string
    year?: string | number
    director?: string
    tags?: Array<string>
    note?: string
    poster?: string
    link?: string
    linkText?: string
    code?: string
    isNew?: boolean
    mediaType?: 'movie' | 'tv'
    stars?: number
}

export interface MusicVipEntity {
    __uid?: string
    isNew: boolean
    link: string
    name: string
}

export interface PhotoEntity {
    __uid?: string
    value: string
    note: string
    date?: string
}

// 时间轴分类 key 可自定义（存进日记 JSON）
export type TimelineCategoryKey = string

export interface TimelineCategoryEntity {
    __uid?: string
    key: TimelineCategoryKey
    title: string
    color: string
}

// 默认分类种子：新日记或旧数据无 categories 定义时使用
export const DEFAULT_TIMELINE_CATEGORIES: Array<TimelineCategoryEntity> = [
    {key: 'web', title: 'Web 应用', color: '#5856D6'},
    {key: 'wubi', title: '五笔输入', color: '#FF2D70'},
    {key: 'data', title: '参数大全', color: '#007AFF'},
    {key: 'canvas', title: 'Canvas', color: '#FF9500'},
    {key: 'theme', title: '掌机主题', color: '#4CD964'},
    {key: 'hardware', title: '硬件固件', color: '#5AC8FA'},
    {key: 'tool', title: '小工具', color: '#8E8E93'},
    {key: 'ios', title: 'iOS App', color: '#0071E3'},
]

/** @deprecated 兼容旧引用名 */
export const TIMELINE_CATEGORIES = DEFAULT_TIMELINE_CATEGORIES

export interface TimelineItemEntity {
    __uid?: string
    title: string
    description: string
    categories: Array<TimelineCategoryKey> // 可多选
    /** @deprecated 旧单类别字段，读取时会并入 categories */
    category?: TimelineCategoryKey
    start: string // YYYY-MM
    end?: string  // 空表示进行中
    link: string
    stars?: number
    fav?: boolean // 特别喜欢
}

// 日记正文结构：分类定义 + 项目列表
export interface TimelineDataEntity {
    categories: Array<TimelineCategoryEntity>
    items: Array<TimelineItemEntity>
}

// 兼容旧数据：category → categories
export function categoriesOf(item: Pick<TimelineItemEntity, 'categories' | 'category'>): Array<TimelineCategoryKey> {
    if (Array.isArray(item.categories) && item.categories.length) {
        return item.categories.filter(Boolean)
    }
    if (item.category) return [item.category]
    return []
}

export function normalizeTimelineItem(item: TimelineItemEntity, fallbackKey = 'web'): TimelineItemEntity {
    const categories = categoriesOf(item)
    return {
        ...item,
        categories: categories.length ? categories : [fallbackKey],
        category: undefined,
    }
}

export function createEmptyTimelineCategory(): TimelineCategoryEntity {
    const key = `cat_${Date.now().toString(36)}`
    return {
        __uid: nextUid(),
        key,
        title: '新分类',
        color: '#8E8E93',
    }
}

// 解析时间轴日记：兼容旧版纯数组
export function parseTimelineContent(content: string): TimelineDataEntity {
    if (!content || !content.trim()) {
        return {
            categories: DEFAULT_TIMELINE_CATEGORIES.map(cat => ({...cat, __uid: nextUid()})),
            items: [],
        }
    }
    const data = JSON.parse(content)
    if (Array.isArray(data)) {
        const cats = DEFAULT_TIMELINE_CATEGORIES.map(cat => ({...cat, __uid: nextUid()}))
        return {
            categories: cats,
            items: data.map((item: TimelineItemEntity) => normalizeTimelineItem(item, cats[0]?.key || 'web')),
        }
    }
    if (data && typeof data === 'object') {
        const rawCats = Array.isArray(data.categories) ? data.categories : []
        const categories = (rawCats.length ? rawCats : DEFAULT_TIMELINE_CATEGORIES).map((cat: TimelineCategoryEntity) => ({
            __uid: cat.__uid || nextUid(),
            key: String(cat.key || nextUid()),
            title: String(cat.title || '未命名'),
            color: String(cat.color || '#8E8E93'),
        }))
        const fallback = categories[0]?.key || 'web'
        const rawItems = Array.isArray(data.items) ? data.items : []
        return {
            categories,
            items: rawItems.map((item: TimelineItemEntity) => normalizeTimelineItem(item, fallback)),
        }
    }
    throw new Error('时间轴内容格式无效')
}

export function serializeTimelineContent(data: TimelineDataEntity): string {
    const categories = stripInternalFields(data.categories).map(cat => ({
        key: cat.key,
        title: cat.title || '未命名',
        color: cat.color || '#8E8E93',
    }))
    const fallback = categories[0]?.key || 'web'
    const items = cleanTimelineItemsForSave(data.items, fallback)
    return prettyJson({categories, items})
}

export function createEmptyIcon(): IconItemEntity {
    return {
        __uid: nextUid(),
        noPadding: true,
        isNew: false,
        isBgBlack: false,
        noRadius: false,
        pageLink: '',
        icon: '',
        name: '',
    }
}

export function createEmptyIconGroup(): IconGroupEntity {
    return {
        __uid: nextUid(),
        title: '新分组',
        subtitle: '',
        icons: [],
    }
}

export function createEmptyMovie(): MovieEntity {
    return {
        __uid: nextUid(),
        title: '',
        titleEn: '',
        year: '',
        director: '',
        tags: [],
        note: '',
        poster: '',
        link: '',
        linkText: '豆瓣',
        code: '',
        isNew: true,
        mediaType: 'movie',
        stars: 5,
    }
}

export function createEmptyMusicVip(): MusicVipEntity {
    return {
        __uid: nextUid(),
        isNew: true,
        link: '',
        name: '',
    }
}

export function createEmptyPhoto(): PhotoEntity {
    return {
        __uid: nextUid(),
        value: '',
        note: '',
    }
}

export function createEmptyTimelineItem(defaultCategory = 'web'): TimelineItemEntity {
    return {
        __uid: nextUid(),
        title: '',
        description: '',
        categories: [defaultCategory],
        start: '',
        end: '',
        link: '',
        stars: undefined,
        fav: false,
    }
}

// 保存前去掉拖拽用的内部字段
export function stripInternalFields<T>(data: T): T {
    return JSON.parse(JSON.stringify(data, (key, value) => {
        if (key === '__uid') return undefined
        return value
    }))
}

export function withUidList<T extends {__uid?: string}>(list: T[]): T[] {
    return list.map(item => ({
        ...item,
        __uid: item.__uid || nextUid(),
    }))
}

export function withUidIconGroups(list: IconGroupEntity[]): IconGroupEntity[] {
    return list.map(group => ({
        ...group,
        __uid: group.__uid || nextUid(),
        icons: withUidList(group.icons || []),
    }))
}

// 网易云 VIP：`1,url,名称` 每行一条
export function parseMusicVipContent(content: string): Array<MusicVipEntity> {
    return content
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => {
            const parts = line.split(',').map(part => part.trim())
            return {
                isNew: parts[0] === '1',
                link: parts[1] || '',
                name: parts.slice(2).join(',') || '',
            }
        })
}

export function serializeMusicVipContent(list: Array<MusicVipEntity>): string {
    return list
        .map(item => `${item.isNew ? '1' : '0'},${item.link},${item.name}`)
        .join('\n')
}

export function parseJsonArrayContent<T>(content: string, fallback: T[]): T[] {
    if (!content || !content.trim()) {
        return fallback
    }
    const data = JSON.parse(content)
    if (!Array.isArray(data)) {
        throw new Error('内容不是 JSON 数组')
    }
    return data as T[]
}

export function prettyJson(data: unknown): string {
    return JSON.stringify(data, null, 2)
}

// 时间轴项目：去掉空 end / 无效 stars，只保留 categories
export function cleanTimelineItemsForSave(
    list: Array<TimelineItemEntity>,
    fallbackKey = 'web',
): Array<Omit<TimelineItemEntity, '__uid' | 'category'>> {
    return stripInternalFields(list).map(item => {
        const cats = categoriesOf(item)
        const next: Omit<TimelineItemEntity, '__uid' | 'category'> = {
            title: item.title || '',
            description: item.description || '',
            categories: cats.length ? cats : [fallbackKey],
            start: item.start || '',
            link: item.link || '',
        }
        if (item.end) next.end = item.end
        if (typeof item.stars === 'number' && !Number.isNaN(item.stars)) {
            next.stars = item.stars
        }
        if (item.fav) next.fav = true
        return next
    })
}

/** @deprecated 使用 serializeTimelineContent */
export function cleanTimelineForSave(list: Array<TimelineItemEntity>) {
    return cleanTimelineItemsForSave(list)
}

// 图标预览：存储的是 key，展示时拼域名
export function resolveQiniuUrl(value: string, baseUrl: string): string {
    if (!value) return ''
    if (/^https?:\/\//i.test(value)) return value
    const base = (baseUrl || 'https://diary-container.kylebing.cn/').replace(/\/?$/, '/')
    return base + value.replace(/^\//, '')
}

/** 列表缩略图：七牛图床走 imageView2，避免列表解码原图卡顿 */
export function qiniuListThumbUrl(url: string, w = 104, h = 136, q = 70): string {
    if (!url) return ''
    const clean = url.split('?')[0]
    // 非七牛域名不能拼处理参数
    if (!/kylebing\.cn|qiniucdn\.com|clouddn\.com|qnssl\.com/i.test(clean)) {
        return url
    }
    return `${clean}?imageView2/1/w/${w}/h/${h}/q/${q}`
}

// 上传完成后：图标存 key，海报/照片存完整 URL
export function toQiniuKey(urlOrKey: string, baseUrl: string): string {
    if (!urlOrKey) return ''
    if (!/^https?:\/\//i.test(urlOrKey)) return urlOrKey
    const base = (baseUrl || '').replace(/\/?$/, '/')
    if (base && urlOrKey.startsWith(base)) {
        return urlOrKey.slice(base.length)
    }
    const match = urlOrKey.match(/\/\/[^/]+\/(.+)$/)
    return match ? match[1] : urlOrKey
}

export type SiteDiaryMeta = Pick<
    EntityDiaryFromServer,
    'id' | 'title' | 'category' | 'temperature' | 'temperature_outside' | 'weather' | 'is_public' | 'is_markdown' | 'date'
>
