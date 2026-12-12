/** Web 顶栏可配置功能（独立于 iOS phone/pad，写入 user-config.webHeaderLayouts） */

export type WebHeaderFeature =
    | 'dateFilter'
    | 'hideContent'
    | 'listStyle'
    | 'calendar'
    | 'bill'
    | 'bank'
    | 'siteData'
    | 'todo'
    | 'categoryDots'
    | 'statistics'
    | 'year'
    | 'password'
    | 'system'
    | 'about'

export type WebHeaderSide = 'left' | 'right'

export interface WebHeaderLayout {
    left: WebHeaderFeature[]
    right: WebHeaderFeature[]
}

export interface WebHeaderLayouts {
    /** Web 手机顶栏 */
    mobile: WebHeaderLayout
    /** Web PC 顶栏 */
    pc: WebHeaderLayout
}

/** iconKey 对应 SVG_ICONS.tab_icons；tabIcon 有则 Navbar 优先用 TabIcon */
export const WEB_HEADER_FEATURE_META: Record<WebHeaderFeature, {
    title: string
    iconKey: string
    tabIcon?: string
}> = {
    dateFilter: {title: '日期', iconKey: 'year', tabIcon: '日历'},
    hideContent: {title: '隐藏', iconKey: 'contentShow', tabIcon: '内容显示'},
    listStyle: {title: '列表', iconKey: 'listSimple', tabIcon: '列表简洁'},
    calendar: {title: '日历', iconKey: 'calendar', tabIcon: '日历'},
    bill: {title: '账单', iconKey: 'billSimple', tabIcon: '账单简单'},
    bank: {title: '银行卡', iconKey: 'card', tabIcon: '银行卡'},
    siteData: {title: '站点数据', iconKey: 'dataSource', tabIcon: '数据源'},
    todo: {title: '待办', iconKey: 'todo', tabIcon: '待办'},
    categoryDots: {title: '类别点阵', iconKey: 'category', tabIcon: '类别'},
    statistics: {title: '统计', iconKey: 'statistics', tabIcon: '统计'},
    year: {title: '年份', iconKey: 'year', tabIcon: '年份'},
    password: {title: '密码库', iconKey: 'key', tabIcon: '密码'},
    system: {title: '系统设置', iconKey: 'cog', tabIcon: '系统设置'},
    about: {title: '关于', iconKey: 'about', tabIcon: '关于'},
}

/** 可选进顶栏的功能（添加 / 搜索 / 菜单固定，不进拖放） */
export const WEB_HEADER_SELECTABLE: WebHeaderFeature[] = [
    'dateFilter',
    'hideContent',
    'listStyle',
    'calendar',
    'bill',
    'bank',
    'siteData',
    'todo',
    'categoryDots',
    'statistics',
    'year',
    'password',
    'system',
    'about',
]

/** 对齐当前网页顶栏默认：PC 左侧功能区；手机日期 + 右侧类别点阵 */
export const WEB_HEADER_DEFAULTS: WebHeaderLayouts = {
    mobile: {
        left: ['dateFilter'],
        right: ['categoryDots'],
    },
    pc: {
        left: ['hideContent', 'listStyle', 'calendar', 'bank', 'siteData', 'bill', 'todo', 'dateFilter'],
        right: [],
    },
}

const FEATURE_SET = new Set<string>(WEB_HEADER_SELECTABLE)

function normalizeFeature(value: unknown): WebHeaderFeature | null {
    if (typeof value !== 'string') return null
    if (value === 'category') return 'categoryDots'
    if (!FEATURE_SET.has(value)) return null
    return value as WebHeaderFeature
}

function uniqueFeatures(list: unknown): WebHeaderFeature[] {
    if (!Array.isArray(list)) return []
    const seen = new Set<WebHeaderFeature>()
    const result: WebHeaderFeature[] = []
    for (const item of list) {
        const feature = normalizeFeature(item)
        if (!feature || seen.has(feature)) continue
        seen.add(feature)
        result.push(feature)
    }
    return result
}

export function sanitizeWebHeaderLayout(layout: Partial<WebHeaderLayout> | null | undefined): WebHeaderLayout {
    return {
        left: uniqueFeatures(layout?.left),
        right: uniqueFeatures(layout?.right),
    }
}

export function sanitizeWebHeaderLayouts(value: unknown): WebHeaderLayouts {
    const raw = value && typeof value === 'object' && !Array.isArray(value)
        ? value as Record<string, unknown>
        : {}
    const mobileRaw = (raw.mobile || raw.phone) as Partial<WebHeaderLayout> | undefined
    const pcRaw = (raw.pc || raw.pad || raw.desktop) as Partial<WebHeaderLayout> | undefined
    return {
        mobile: sanitizeWebHeaderLayout(mobileRaw) ,
        pc: sanitizeWebHeaderLayout(pcRaw),
    }
}

/** 未配置时用默认；已配置但为空数组则尊重「全部隐藏」 */
export function resolveWebHeaderLayouts(value: unknown): WebHeaderLayouts {
    if (value == null) return structuredClone(WEB_HEADER_DEFAULTS)
    const sanitized = sanitizeWebHeaderLayouts(value)
    const raw = value as Record<string, unknown>
    const hasMobile = !!(raw.mobile || raw.phone)
    const hasPc = !!(raw.pc || raw.pad || raw.desktop)
    return {
        mobile: hasMobile ? sanitized.mobile : structuredClone(WEB_HEADER_DEFAULTS.mobile),
        pc: hasPc ? sanitized.pc : structuredClone(WEB_HEADER_DEFAULTS.pc),
    }
}

export function webHeaderLayoutContains(layout: WebHeaderLayout, feature: WebHeaderFeature): boolean {
    return layout.left.includes(feature) || layout.right.includes(feature)
}

export function unusedWebHeaderFeatures(layout: WebHeaderLayout): WebHeaderFeature[] {
    return WEB_HEADER_SELECTABLE.filter(feature => !webHeaderLayoutContains(layout, feature))
}

export function removeWebHeaderFeature(layout: WebHeaderLayout, feature: WebHeaderFeature): WebHeaderLayout {
    return {
        left: layout.left.filter(item => item !== feature),
        right: layout.right.filter(item => item !== feature),
    }
}

export function insertWebHeaderFeature(
    layout: WebHeaderLayout,
    feature: WebHeaderFeature,
    side: WebHeaderSide,
    index: number,
): WebHeaderLayout {
    const cleared = removeWebHeaderFeature(layout, feature)
    const target = [...(side === 'left' ? cleared.left : cleared.right)]
    const at = Math.min(Math.max(index, 0), target.length)
    target.splice(at, 0, feature)
    return side === 'left'
        ? {left: target, right: cleared.right}
        : {left: cleared.left, right: target}
}
