import axios from "axios"
import {AiConfig} from "@/entity/UserConfig"

export interface AiDiaryPayload {
    title: string
    content: string
}

export interface AiProcessRequest {
    config: AiConfig
    instruction: string
    title: string
    content: string
    signal?: AbortSignal
}

export const AI_TITLE_MARK = '<<<DIARY_TITLE>>>'
export const AI_CONTENT_MARK = '<<<DIARY_CONTENT>>>'
export const AI_END_MARK = '<<<DIARY_END>>>'

const SYSTEM_PROMPT = `你是日记写作助手。根据用户要求处理日记的标题和正文。
必须严格按下面格式输出，不要 Markdown 代码块，不要解释，不要输出格式以外的任何文字：

${AI_TITLE_MARK}
处理后的标题，保持单行
${AI_CONTENT_MARK}
处理后的正文，保留必要换行
${AI_END_MARK}

如果用户只要求改标题或只改内容，另一项保持原样。
保持原文语言和日记口吻，除非用户明确要求改变。`

function buildChatCompletionsUrl(rawUrl: string): string {
    const trimmed = rawUrl.trim().replace(/\/+$/, '')
    if (/\/chat\/completions$/i.test(trimmed)) {
        return trimmed
    }
    return `${trimmed}/chat/completions`
}

function isDeepSeekUrl(url: string): boolean {
    return /deepseek/i.test(url)
}

function stripModelWrappers(text: string): string {
    return text
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/```(?:json|text|markdown)?\s*([\s\S]*?)```/gi, '$1')
        .trim()
}

function extractDelimitedPayload(text: string): AiDiaryPayload | null {
    const titleIndex = text.indexOf(AI_TITLE_MARK)
    const contentIndex = text.indexOf(AI_CONTENT_MARK)
    if (titleIndex < 0 || contentIndex < 0 || contentIndex <= titleIndex) {
        return null
    }
    const endIndex = text.indexOf(AI_END_MARK, contentIndex + AI_CONTENT_MARK.length)
    const title = text.slice(titleIndex + AI_TITLE_MARK.length, contentIndex).trim()
    const content = text.slice(
        contentIndex + AI_CONTENT_MARK.length,
        endIndex >= 0 ? endIndex : undefined,
    ).replace(/^\n/, '').replace(/\n$/, '')
    return {title, content}
}

function coerceText(value: unknown): string | null {
    if (typeof value === 'string') return value
    if (typeof value === 'number' || typeof value === 'boolean') return String(value)
    return null
}

function extractJsonPayload(text: string): AiDiaryPayload | null {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start < 0 || end <= start) {
        return null
    }
    const raw = text.slice(start, end + 1)
    const candidates = [raw, raw.replace(/\r?\n/g, '\\n')]
    for (const candidate of candidates) {
        try {
            const parsed = JSON.parse(candidate) as Record<string, unknown>
            const title = coerceText(parsed.title)
            const content = coerceText(parsed.content)
            if (title !== null && content !== null) {
                return {title, content}
            }
        } catch {
            // 继续尝试下一种解析
        }
    }
    return null
}

export function parseAiDiaryResponse(text: string): AiDiaryPayload | null {
    const cleaned = stripModelWrappers(text)
    if (!cleaned) return null
    return extractDelimitedPayload(cleaned) || extractJsonPayload(cleaned)
}

function readMessageContent(data: unknown): string {
    if (!data || typeof data !== 'object') return ''
    const choices = (data as {choices?: unknown}).choices
    if (!Array.isArray(choices) || !choices[0] || typeof choices[0] !== 'object') return ''
    const message = (choices[0] as {message?: Record<string, unknown>}).message
    if (!message) return ''

    const parts = [message.content, message.reasoning_content]
    for (const part of parts) {
        if (typeof part === 'string' && part.trim()) {
            return part
        }
        if (Array.isArray(part)) {
            const joined = part
                .map(item => {
                    if (typeof item === 'string') return item
                    if (item && typeof item === 'object' && typeof (item as {text?: unknown}).text === 'string') {
                        return (item as {text: string}).text
                    }
                    return ''
                })
                .join('')
            if (joined.trim()) return joined
        }
    }
    return ''
}

function readErrorMessage(data: unknown, fallback: string): string {
    if (!data || typeof data !== 'object') return fallback
    const body = data as {error?: {message?: unknown}, message?: unknown}
    if (typeof body.error?.message === 'string' && body.error.message) {
        return body.error.message
    }
    if (typeof body.message === 'string' && body.message) {
        return body.message
    }
    return fallback
}

function buildUserPrompt(request: AiProcessRequest): string {
    return [
        `用户要求：\n${request.instruction.trim()}`,
        `当前标题：\n${request.title || '（空）'}`,
        `当前内容：\n${request.content || '（空）'}`,
        `请只按系统规定的 ${AI_TITLE_MARK} / ${AI_CONTENT_MARK} / ${AI_END_MARK} 格式返回。`,
    ].join('\n\n')
}

async function requestAiText(
    request: AiProcessRequest,
    messages: Array<{role: 'system' | 'user' | 'assistant', content: string}>,
    extraBody: Record<string, unknown> = {},
): Promise<string> {
    const url = buildChatCompletionsUrl(request.config.url)
    const res = await axios.post(url, {
        model: request.config.model,
        stream: false,
        messages,
        ...extraBody,
    }, {
        timeout: 120000,
        signal: request.signal,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${request.config.key}`,
        },
    })
    return readMessageContent(res.data)
}

function wrapRequestError(err: unknown): never {
    if (axios.isCancel(err) || (err instanceof Error && (err.name === 'CanceledError' || err.name === 'AbortError'))) {
        throw err
    }
    if (axios.isAxiosError(err)) {
        if (err.code === 'ERR_CANCELED') {
            throw err
        }
        if (err.response) {
            throw new Error(readErrorMessage(err.response.data, err.message || 'AI 请求失败'))
        }
        if (err.code === 'ECONNABORTED') {
            throw new Error('AI 请求超时，请稍后重试')
        }
        throw new Error('无法连接 AI 服务，请检查 URL、网络或跨域设置')
    }
    if (err instanceof Error) {
        throw err
    }
    throw new Error('AI 处理失败')
}

export async function processDiaryWithAi(request: AiProcessRequest): Promise<AiDiaryPayload> {
    const url = buildChatCompletionsUrl(request.config.url)
    const extraBody = isDeepSeekUrl(url) ? {thinking: {type: 'disabled'}} : {}
    const messages = [
        {role: 'system' as const, content: SYSTEM_PROMPT},
        {role: 'user' as const, content: buildUserPrompt(request)},
    ]

    try {
        let rawText = ''
        let requestExtraBody = extraBody
        try {
            rawText = await requestAiText(request, messages, requestExtraBody)
        } catch (err) {
            // 非 DeepSeek 或不识别 thinking 参数时，退回通用请求
            if (axios.isAxiosError(err) && err.response && Object.keys(requestExtraBody).length > 0) {
                requestExtraBody = {}
                rawText = await requestAiText(request, messages)
            } else {
                throw err
            }
        }

        const parsed = parseAiDiaryResponse(rawText)
        if (parsed) {
            return parsed
        }

        // 第一次没按格式返回时，再要求模型按固定格式重写一次
        const repairedText = await requestAiText(request, [
            {role: 'system', content: SYSTEM_PROMPT},
            {
                role: 'user',
                content: [
                    '上次输出不符合规定格式。请把处理结果严格改写成系统规定格式，不要解释。',
                    `用户要求：\n${request.instruction.trim()}`,
                    `当前标题：\n${request.title || '（空）'}`,
                    `当前内容：\n${request.content || '（空）'}`,
                    `上次输出：\n${rawText || '（空）'}`,
                ].join('\n\n'),
            },
        ], requestExtraBody)
        const repaired = parseAiDiaryResponse(repairedText)
        if (repaired) {
            return repaired
        }
        throw new Error('AI 返回内容无法解析，请换个说法再试')
    } catch (err: unknown) {
        wrapRequestError(err)
    }
}
