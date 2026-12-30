import {AiConfig} from "@/entity/UserConfig"

const AI_CONFIG_LOCAL_PREFIX = 'DiaryAiConfig:'

export const EMPTY_AI_CONFIG: AiConfig = {
    url: '',
    key: '',
    model: '',
}

export function normalizeAiConfig(value: unknown): AiConfig {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return {...EMPTY_AI_CONFIG}
    }
    const raw = value as Record<string, unknown>
    return {
        url: typeof raw.url === 'string' ? raw.url.trim() : '',
        key: typeof raw.key === 'string' ? raw.key.trim() : '',
        model: typeof raw.model === 'string' ? raw.model.trim() : '',
    }
}

export function isAiConfigReady(config: AiConfig): boolean {
    return Boolean(config.url && config.key && config.model)
}

/** 解析用户粘贴的 url= / key= / model= 或 JSON 配置 */
export function parseAiConfigText(text: string): Partial<AiConfig> {
    const trimmed = text.trim()
    if (!trimmed) return {}

    if (trimmed.startsWith('{')) {
        try {
            return normalizeAiConfig(JSON.parse(trimmed))
        } catch {
            // 继续按行解析
        }
    }

    const result: Partial<AiConfig> = {}
    trimmed.split(/\r?\n/).forEach(line => {
        const match = line.match(/^\s*(url|key|model)\s*[=:]\s*(.+?)\s*$/i)
        if (!match) return
        const field = match[1].toLowerCase() as keyof AiConfig
        result[field] = match[2].trim().replace(/^['"]|['"]$/g, '')
    })
    return result
}

export function formatAiConfigText(config: AiConfig): string {
    return [
        `url=${config.url}`,
        `key=${config.key}`,
        `model=${config.model}`,
    ].join('\n')
}

function localStorageKey(uid: number): string {
    return `${AI_CONFIG_LOCAL_PREFIX}${uid || 0}`
}

export function loadLocalAiConfig(uid: number): AiConfig {
    try {
        const raw = localStorage.getItem(localStorageKey(uid))
        if (!raw) return {...EMPTY_AI_CONFIG}
        return normalizeAiConfig(JSON.parse(raw))
    } catch {
        return {...EMPTY_AI_CONFIG}
    }
}

export function saveLocalAiConfig(uid: number, config: AiConfig) {
    const nextConfig = normalizeAiConfig(config)
    if (!nextConfig.url && !nextConfig.key && !nextConfig.model) {
        localStorage.removeItem(localStorageKey(uid))
        return
    }
    localStorage.setItem(localStorageKey(uid), JSON.stringify(nextConfig))
}

/** 服务端没有完整 AI 配置时，回落到本机保存的配置 */
export function mergeAiConfig(serverValue: unknown, uid: number): AiConfig {
    const serverConfig = normalizeAiConfig(serverValue)
    if (isAiConfigReady(serverConfig)) {
        saveLocalAiConfig(uid, serverConfig)
        return serverConfig
    }
    const localConfig = loadLocalAiConfig(uid)
    if (isAiConfigReady(localConfig) || localConfig.url || localConfig.key || localConfig.model) {
        return localConfig
    }
    return serverConfig
}
