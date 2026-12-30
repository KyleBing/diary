export interface UserConfig {
    uid: number
    theme: string
    default_diary_category: string
    editor_mode: string
    config_json: UserConfigJson
    date_modify: string | null
}

export interface HeaderLayoutConfig {
    left?: string[]
    right?: string[]
}

export interface HeaderLayoutsConfig {
    phone?: HeaderLayoutConfig
    phoneCenter?: HeaderLayoutConfig
    phoneLeading?: HeaderLayoutConfig
    pad?: HeaderLayoutConfig
    phoneLogoMode?: 'centerToggle' | 'leadingMenu'
}

export interface WebHeaderLayoutConfig {
    left?: string[]
    right?: string[]
}

export interface WebHeaderLayoutsConfig {
    mobile?: WebHeaderLayoutConfig
    pc?: WebHeaderLayoutConfig
}

export interface AiConfig {
    url: string
    key: string
    model: string
}

export interface UserConfigJson {
    isHideCompletedTodos?: boolean
    // 保存日记后是否自动跳转到详情页；未设置时默认不跳转
    isRedirectToDetailAfterSave?: boolean
    // 用户手动隐藏的日记类别 name_en 列表
    hiddenCategories?: string[]
    // iOS 客户端顶栏布局（个人同步）
    headerLayouts?: HeaderLayoutsConfig
    // Web 移动端 / PC 顶栏布局（独立于 iOS，避免互相覆盖）
    webHeaderLayouts?: WebHeaderLayoutsConfig
    // 个人 AI 接口：url / key / model 都填好后才显示编辑页 AI 功能
    aiConfig?: AiConfig
    [key: string]: unknown
}

export interface UserConfigPayload {
    theme?: string
    default_diary_category?: string
    editor_mode?: string
    config_json?: UserConfigJson
}
