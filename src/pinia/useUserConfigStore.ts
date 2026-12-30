import {defineStore} from "pinia"
import userConfigApi from "@/api/userConfigApi"
import {AiConfig, UserConfig, UserConfigJson} from "@/entity/UserConfig"
import {resolveWebHeaderLayouts, WebHeaderLayouts} from "@/entity/WebHeaderLayout"
import {isAiConfigReady, mergeAiConfig, normalizeAiConfig, saveLocalAiConfig} from "@/utility/aiConfig"
import {getAuthorization} from "@/utility"

// 用户配置的安全默认值，避免接口返回字段缺失时组件读取到 undefined。
const DEFAULT_USER_CONFIG: UserConfig = {
    uid: 0,
    theme: '',
    default_diary_category: '',
    editor_mode: '',
    config_json: {},
    date_modify: null,
}

// 后端可能返回 null、字符串等异常值，这里统一兜底为对象配置。
function normalizeConfigJson(value: unknown): UserConfigJson {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
        return value as UserConfigJson
    }
    return {}
}

export const useUserConfigStore = defineStore('userConfigStore', {
    state: () => ({
        config: {...DEFAULT_USER_CONFIG} as UserConfig,
        // 标记是否已拉取，避免同一页面生命周期内重复请求。
        isFetched: false,
        // 保存中状态供页面禁用按钮或展示 loading。
        isSaving: false,
    }),
    getters: {
        isHideCompletedTodos(state): boolean {
            return state.config.config_json.isHideCompletedTodos === true
        },
        // 默认 false：保存后留在编辑页
        isRedirectToDetailAfterSave(state): boolean {
            return state.config.config_json.isRedirectToDetailAfterSave === true
        },
        // 隐藏的类别列表，非数组时视为未隐藏任何类别
        hiddenCategories(state): string[] {
            const value = state.config.config_json.hiddenCategories
            return Array.isArray(value) ? value.filter(item => typeof item === 'string') : []
        },
        headerLayouts(state) {
            const value = state.config.config_json.headerLayouts
            if (value && typeof value === 'object' && !Array.isArray(value)) {
                return value
            }
            return null
        },
        /** Web 顶栏：未配置时回落默认（对齐当前网页布局） */
        webHeaderLayouts(state): WebHeaderLayouts {
            return resolveWebHeaderLayouts(state.config.config_json.webHeaderLayouts)
        },
        aiConfig(state): AiConfig {
            return normalizeAiConfig(state.config.config_json.aiConfig)
        },
        isAiConfigured(): boolean {
            return isAiConfigReady(this.aiConfig)
        },
    },
    actions: {
        APPLY_CONFIG(config: UserConfig) {
            // 接口配置覆盖默认值，并单独规范化可扩展的 config_json 字段。
            const configJson = normalizeConfigJson(config.config_json)
            const uid = config.uid || getAuthorization()?.uid || 0
            this.config = {
                ...DEFAULT_USER_CONFIG,
                ...config,
                config_json: {
                    ...configJson,
                    aiConfig: mergeAiConfig(configJson.aiConfig, uid),
                },
            }
            this.isFetched = true
        },
        async fetchConfig(force = false) {
            if (this.isFetched && !force) {
                return this.config
            }
            const res = await userConfigApi.get()
            this.APPLY_CONFIG(res.data)
            return this.config
        },
        async saveConfigJson(configJson: Partial<UserConfigJson>) {
            this.isSaving = true
            // 只合并本次修改的配置项，保留已有的用户配置。
            const nextConfigJson = {
                ...this.config.config_json,
                ...configJson,
            }
            if (configJson.aiConfig) {
                saveLocalAiConfig(this.config.uid || getAuthorization()?.uid || 0, normalizeAiConfig(configJson.aiConfig))
            }
            try {
                const res = await userConfigApi.save({config_json: nextConfigJson})
                this.APPLY_CONFIG(res.data)
                return this.config
            } finally {
                this.isSaving = false
            }
        },
    },
})
