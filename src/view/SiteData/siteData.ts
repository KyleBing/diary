import {EntityDiaryFromServer} from "@/view/DiaryList/Diary.ts";

// 与首页 /me 消费端约定的日记标题（关键词）
export const SITE_DATA_KEYWORDS = {
    iconList: '首页-图标列表.json',
    movieShare: '首页-电影分享',
    musicVip: '网易云VIP会员分享.json',
    photos: '/me 个人照片 json 数据.json',
} as const

export type SiteDataTabKey = keyof typeof SITE_DATA_KEYWORDS

export const SITE_DATA_TABS: Array<{ key: SiteDataTabKey, label: string }> = [
    {key: 'iconList', label: '图标列表'},
    {key: 'movieShare', label: '电影分享'},
    {key: 'musicVip', label: '网易云 VIP'},
    {key: 'photos', label: '个人照片'},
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

// 图标预览：存储的是 key，展示时拼域名
export function resolveQiniuUrl(value: string, baseUrl: string): string {
    if (!value) return ''
    if (/^https?:\/\//i.test(value)) return value
    const base = (baseUrl || 'https://diary-container.kylebing.cn/').replace(/\/?$/, '/')
    return base + value.replace(/^\//, '')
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
