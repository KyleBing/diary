export interface UserConfig {
    uid: number
    theme: string
    default_diary_category: string
    editor_mode: string
    config_json: UserConfigJson
    date_modify: string | null
}

export interface UserConfigJson {
    isHideCompletedTodos?: boolean
    // 保存日记后是否自动跳转到详情页；未设置时默认不跳转
    isRedirectToDetailAfterSave?: boolean
    // 用户手动隐藏的日记类别 name_en 列表
    hiddenCategories?: string[]
    [key: string]: unknown
}

export interface UserConfigPayload {
    theme?: string
    default_diary_category?: string
    editor_mode?: string
    config_json?: UserConfigJson
}
