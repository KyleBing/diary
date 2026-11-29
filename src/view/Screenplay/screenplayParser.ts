/**
 * 剧本文本解析：兼容 Fountain 语法，并支持中文剧本常见的「角色：台词」写法
 *
 * 场景   内景 咖啡馆 - 日 / 外景… / INT. … / 日 内 咖啡馆 / 第3场… / .强制场景
 * 角色   张三：台词   张三（低声）：台词   @张三（下一行起为台词）   英文大写名
 * 括号   （低声）     对白中单独一行
 * 转场   切至：/ 淡出 / >强制转场        居中  >文字<
 * 备注   [[备注]]     分幕 # 第一幕     梗概 = 一句话    分页 ===
 * 歌词   ~歌词        强制动作 !文字    注释掉 /* … *\/
 * 强调   **粗体**  *斜体*  _下划线_
 */

export type SPElementType =
    | 'scene' | 'action' | 'character' | 'parenthetical' | 'dialogue'
    | 'transition' | 'centered' | 'lyric' | 'section' | 'synopsis' | 'note' | 'page_break'

export type SPLineType = SPElementType | 'blank' | 'boneyard'

export interface SPElement {
    type: SPElementType
    text: string            // 去掉标记后的文字
    line: number            // 源文本行号，从 0 开始
    gap: boolean            // 源文本中前面有空行
    sceneNumber?: string    // 场景编号
    level?: number          // 分幕层级
    name?: string           // 角色名（不含扩展）
    ext?: string            // 角色扩展，如（画外音）
    dual?: boolean          // 双人同时对白的第二人
}

export interface SPLineInfo {
    type: SPLineType
    nameEnd?: number        // 「角色：台词」行中角色部分的结束位置，用于编辑器着色
}

export interface SPParseResult {
    lines: string[]
    elements: SPElement[]
    lineInfo: SPLineInfo[]
}

// 场景标题：内景/外景/INT/EXT，可带编号前缀
const SCENE_RE = /^(?:\d+[-—.、．]?\d*\s*)?(内外景|外内景|内[\/／]外景?|外[\/／]内景?|内景|外景|INT\.?[\/／]EXT\.?|EXT\.?[\/／]INT\.?|I[\/／]E\.?|INT\.|EXT\.|EST\.|INT|EXT|EST)(?=[\s.。．:：、]|$)/i
// 中文「时间 内外 地点」写法：日 内 咖啡馆 / 1-2 夜/外/街道
const SCENE_TIME_FIRST_RE = /^(?:\d+[-—.、．]?\d*\s*)?(日|夜|晨|昏|黄昏|清晨|傍晚|深夜|午夜|凌晨|白天|夜晚|早|晚)\s*[\/／·、\s]\s*(内外|外内|内|外)景?(?=[\s\/／·、]|$)/
// 第N场
const SCENE_NUMBERED_RE = /^第[一二三四五六七八九十百千零〇\d]+场/
// 中文转场词，可带冒号或句号
const TRANSITION_ZH_RE = /^(切至|切到|切入|切出|切回|叠化|叠化至|淡入|淡出|渐隐|渐显|划至|划入|划出|闪回|闪回结束|回到现实|硬切|跳切|溶至|溶入|黑场|定格|转场)[：:。.]?$/
// 英文转场：CUT TO: / FADE OUT.
const TRANSITION_EN_RE = /^([A-Z][A-Z\s]*TO:|FADE (IN|OUT)[.:]?|CUT TO BLACK[.:]?|FADE TO BLACK[.:]?)$/
// 「角色：台词」，角色名不含标点空格，最长 12 字；排除网址
const COLON_DIALOGUE_RE = /^([^\s：:（()）\[\]，。！？、,.!?“”"'《》<>@#=~*\/\\]{1,12}?)\s*(\^)?\s*([（(][^）)]*[）)])?\s*(\^)?\s*[：:](?!\/\/)\s*(.*)$/
// 英文大写角色名
const CHARACTER_CAPS_RE = /^[A-Z][A-Z0-9 ._\-']*?(\s*\([^)]*\))?\s*(\^)?$/
// 括号行
const PAREN_RE = /^[（(].*[）)]$/
// 被视为角色扩展而非表演提示的括号内容
const CHARACTER_EXT_RE = /^[（(]\s*(画外音|画外|旁白|内心|内心独白|心声|电话|电话中|续|接上|V\.?O\.?|O\.?S\.?|O\.?C\.?|CONT'?D)\s*[）)]$/i
// 场景末尾的自定义编号 #12A#
const SCENE_NUMBER_RE = /\s*#([\w.\-]+)#\s*$/

/** 判断单行是否为场景标题 */
export function isSceneHeading(text: string): boolean {
    return SCENE_RE.test(text) || SCENE_TIME_FIRST_RE.test(text) || SCENE_NUMBERED_RE.test(text)
}

/** 判断单行是否为转场 */
export function isTransition(text: string): boolean {
    return TRANSITION_ZH_RE.test(text) || TRANSITION_EN_RE.test(text)
}

/** 判断单行是否会被识别为「角色：台词」 */
export function isColonDialogue(text: string): boolean {
    return COLON_DIALOGUE_RE.test(text)
}

// 拆出角色名和扩展
function splitCharacter(raw: string): { name: string, ext: string, dual: boolean } {
    let text = raw.trim()
    let dual = false
    if (text.endsWith('^')) {
        dual = true
        text = text.slice(0, -1).trim()
    }
    const m = text.match(/^(.*?)\s*([（(][^）)]*[）)])$/)
    if (m && m[1]) {
        return {name: m[1].trim(), ext: m[2], dual}
    }
    return {name: text, ext: '', dual}
}

/** 解析剧本正文 */
export function parseScreenplay(source: string): SPParseResult {
    const lines = (source || '').replace(/\r\n?/g, '\n').split('\n')
    const elements: SPElement[] = []
    const lineInfo: SPLineInfo[] = new Array(lines.length)

    let inBoneyard = false
    let inDialogue = false          // @角色 / 大写角色 之后，直到空行都是对白
    let colonState: 'none' | 'spoken' | 'paren' = 'none' // 「角色：台词」之后允许接括号和续写
    let prevBlank = true
    let sceneCounter = 0

    for (let i = 0; i < lines.length; i++) {
        const raw = lines[i]
        const trimmed = raw.trim()

        // 注释块 /* ... */
        if (inBoneyard) {
            lineInfo[i] = {type: 'boneyard'}
            if (raw.includes('*/')) inBoneyard = false
            continue
        }
        if (trimmed.startsWith('/*')) {
            lineInfo[i] = {type: 'boneyard'}
            inBoneyard = !trimmed.slice(2).includes('*/')
            continue
        }

        if (!trimmed) {
            lineInfo[i] = {type: 'blank'}
            prevBlank = true
            inDialogue = false
            colonState = 'none'
            continue
        }

        const gap = prevBlank
        prevBlank = false
        const push = (type: SPElementType, text: string, extra: Partial<SPElement> = {}) => {
            elements.push({type, text, line: i, gap, ...extra})
        }
        const mark = (type: SPLineType, nameEnd?: number) => {
            lineInfo[i] = nameEnd === undefined ? {type} : {type, nameEnd}
        }

        // 对白块内部
        if (inDialogue) {
            if (PAREN_RE.test(trimmed)) {
                push('parenthetical', trimmed)
                mark('parenthetical')
            } else {
                push('dialogue', trimmed)
                mark('dialogue')
            }
            continue
        }
        // 「角色：台词」之后紧跟的括号行，以及括号后的续写台词
        if (colonState !== 'none') {
            if (PAREN_RE.test(trimmed)) {
                push('parenthetical', trimmed)
                mark('parenthetical')
                colonState = 'paren'
                continue
            }
            if (colonState === 'paren') {
                push('dialogue', trimmed)
                mark('dialogue')
                colonState = 'spoken'
                continue
            }
            colonState = 'none'
        }

        // 整行备注
        if (/^\[\[[\s\S]*\]\]$/.test(trimmed)) {
            push('note', trimmed.slice(2, -2).trim())
            mark('note')
            continue
        }
        // 分页
        if (/^={3,}$/.test(trimmed)) {
            push('page_break', '')
            mark('page_break')
            continue
        }
        // 分幕
        const section = trimmed.match(/^(#{1,6})\s*(.*)$/)
        if (section) {
            push('section', section[2], {level: section[1].length})
            mark('section')
            continue
        }
        // 梗概
        if (/^=(?!=)/.test(trimmed)) {
            push('synopsis', trimmed.slice(1).trim())
            mark('synopsis')
            continue
        }
        // 歌词
        if (trimmed.startsWith('~')) {
            push('lyric', trimmed.slice(1).trim())
            mark('lyric')
            continue
        }
        // 强制动作
        if (trimmed.startsWith('!')) {
            push('action', trimmed.slice(1))
            mark('action')
            continue
        }
        // 居中
        if (/^>.*<$/.test(trimmed)) {
            push('centered', trimmed.slice(1, -1).trim())
            mark('centered')
            continue
        }
        // 强制转场
        if (trimmed.startsWith('>')) {
            push('transition', trimmed.slice(1).trim())
            mark('transition')
            continue
        }
        // 场景
        const forcedScene = /^\.(?!\.)/.test(trimmed)
        if (forcedScene || isSceneHeading(trimmed)) {
            let text = forcedScene ? trimmed.slice(1).trim() : trimmed
            let sceneNumber: string
            const numberMatch = text.match(SCENE_NUMBER_RE)
            if (numberMatch) {
                sceneNumber = numberMatch[1]
                text = text.replace(SCENE_NUMBER_RE, '')
                const n = parseInt(sceneNumber)
                if (!isNaN(n)) sceneCounter = n
            } else {
                sceneNumber = String(++sceneCounter)
            }
            push('scene', text, {sceneNumber})
            mark('scene')
            continue
        }
        // 转场
        if (isTransition(trimmed)) {
            push('transition', trimmed)
            mark('transition')
            continue
        }
        // @强制角色，下一行起为台词
        if (trimmed.startsWith('@')) {
            const {name, ext, dual} = splitCharacter(trimmed.slice(1))
            push('character', name, {name, ext, dual})
            mark('character')
            inDialogue = true
            continue
        }
        // 角色：台词
        const colon = trimmed.match(COLON_DIALOGUE_RE)
        if (colon) {
            const name = colon[1]
            const dual = !!(colon[2] || colon[4])
            const paren = colon[3] || ''
            let speech = colon[5]
            const isExt = paren && CHARACTER_EXT_RE.test(paren)
            push('character', name, {name, ext: isExt ? paren : '', dual})
            if (paren && !isExt) {
                push('parenthetical', paren)
            }
            // 冒号后紧跟的括号视为表演提示：张三：（低声）台词
            const leadParen = speech.match(/^([（(][^）)]*[）)])\s*(.*)$/)
            if (leadParen) {
                push('parenthetical', leadParen[1])
                speech = leadParen[2]
            }
            const offset = raw.indexOf(trimmed)
            mark('character', offset + colon[0].length - colon[5].length)
            if (speech) {
                push('dialogue', speech)
                colonState = 'spoken'
            } else if (leadParen) {
                colonState = 'paren'
            } else {
                // 只有「角色：」时，后续行都是台词
                inDialogue = true
            }
            continue
        }
        // 英文大写角色名：前有空行、后有内容
        const nextLine = lines[i + 1]
        if (gap && nextLine !== undefined && nextLine.trim() && /[A-Z]/.test(trimmed) && CHARACTER_CAPS_RE.test(trimmed)) {
            const {name, ext, dual} = splitCharacter(trimmed)
            push('character', name, {name, ext, dual})
            mark('character')
            inDialogue = true
            continue
        }

        push('action', raw.replace(/^\s+/, (s) => s.replace(/\t/g, '    ')))
        mark('action')
    }

    return {lines, elements, lineInfo}
}


/* ---------------- 字数与统计 ---------------- */

const HAN_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g

/** 字数：汉字按字计，英文按词计 */
export function countWords(text: string): number {
    const han = (text.match(HAN_RE) || []).length
    const latin = (text.replace(HAN_RE, ' ').match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length
    return han + latin
}

// 去掉行内备注和强调标记
function plainText(text: string): string {
    return text.replace(/\[\[[\s\S]*?\]\]/g, '').replace(/[*_]/g, '')
}

export interface SPSceneHeading {
    intExt: string      // 内 / 外 / 内外
    location: string
    time: string
}

/** 拆解场景标题 */
export function parseSceneHeading(text: string): SPSceneHeading {
    const heading = text.replace(/^(?:\d+[-—.、．]?\d*\s+)/, '').trim()
    const normalize = (s: string) => {
        const v = s.toUpperCase().replace(/[.．景\s]/g, '')
        if (/^(内外|外内|内[\/／]外|外[\/／]内|INT[\/／]EXT|EXT[\/／]INT|I[\/／]E)$/.test(v)) return '内外'
        if (/^(内|INT)$/.test(v)) return '内'
        if (/^(外|EXT|EST)$/.test(v)) return '外'
        return ''
    }
    const timeFirst = heading.match(/^(日|夜|晨|昏|黄昏|清晨|傍晚|深夜|午夜|凌晨|白天|夜晚|早|晚)\s*[\/／·、\s]\s*(内外|外内|内|外)景?[\s\/／·、]*(.*)$/)
    if (timeFirst) {
        return {intExt: normalize(timeFirst[2]), location: timeFirst[3].trim(), time: timeFirst[1]}
    }
    const prefix = heading.match(/^(内外景|外内景|内[\/／]外景?|外[\/／]内景?|内景|外景|INT\.?[\/／]EXT\.?|EXT\.?[\/／]INT\.?|I[\/／]E\.?|INT\.?|EXT\.?|EST\.?)[\s.。．:：、]*(.*)$/i)
    const intExt = prefix ? normalize(prefix[1]) : ''
    const rest = prefix ? prefix[2] : heading
    const dash = rest.match(/^(.*?)\s*[-—–]+\s*([^-—–]*)$/)
    if (dash) {
        return {intExt, location: dash[1].trim(), time: dash[2].trim()}
    }
    return {intExt, location: rest.trim(), time: ''}
}

export interface SPSceneInfo {
    number: string
    heading: string
    line: number
    endLine: number         // 场景结束行（不含）
    location: string
    time: string
    intExt: string
    synopsis: string[]
    characters: string[]
    words: number
}

export interface SPCharacterInfo {
    name: string
    lines: number           // 台词段数
    words: number           // 台词字数
    scenes: number          // 出场场次
    firstLine: number
    dialogueLines: number[] // 每段台词所在行，用于跳转
}

export interface SPOutlineItem {
    type: 'section' | 'scene' | 'synopsis'
    text: string
    line: number
    level: number
    sceneNumber?: string
}

export interface SPStats {
    words: number
    dialogueWords: number
    scenes: SPSceneInfo[]
    characters: SPCharacterInfo[]
    outline: SPOutlineItem[]
    locations: { name: string, count: number }[]
    intExtCount: Record<string, number>
    timeCount: Record<string, number>
}

/** 统计字数、场景、角色、大纲 */
export function analyzeScreenplay(result: SPParseResult): SPStats {
    const scenes: SPSceneInfo[] = []
    const characterMap = new Map<string, SPCharacterInfo>()
    const characterScenes = new Map<string, Set<number>>()
    const outline: SPOutlineItem[] = []
    let words = 0
    let dialogueWords = 0
    let currentCharacter = ''
    let currentScene: SPSceneInfo | null = null
    let sectionLevel = 0

    for (const el of result.elements) {
        switch (el.type) {
            case 'scene': {
                if (currentScene) currentScene.endLine = el.line
                const heading = parseSceneHeading(el.text)
                currentScene = {
                    number: el.sceneNumber || '',
                    heading: el.text,
                    line: el.line,
                    endLine: result.lines.length,
                    synopsis: [],
                    characters: [],
                    words: 0,
                    ...heading,
                }
                scenes.push(currentScene)
                outline.push({type: 'scene', text: el.text, line: el.line, level: sectionLevel + 1, sceneNumber: el.sceneNumber})
                words += countWords(el.text)
                break
            }
            case 'section':
                sectionLevel = el.level || 1
                outline.push({type: 'section', text: el.text, line: el.line, level: sectionLevel})
                break
            case 'synopsis':
                outline.push({type: 'synopsis', text: el.text, line: el.line, level: sectionLevel + 1})
                if (currentScene) currentScene.synopsis.push(el.text)
                break
            case 'character': {
                currentCharacter = el.name || el.text
                let info = characterMap.get(currentCharacter)
                if (!info) {
                    info = {name: currentCharacter, lines: 0, words: 0, scenes: 0, firstLine: el.line, dialogueLines: []}
                    characterMap.set(currentCharacter, info)
                    characterScenes.set(currentCharacter, new Set())
                }
                info.lines++
                info.dialogueLines.push(el.line)
                if (currentScene) {
                    characterScenes.get(currentCharacter)!.add(currentScene.line)
                    if (!currentScene.characters.includes(currentCharacter)) {
                        currentScene.characters.push(currentCharacter)
                    }
                }
                break
            }
            case 'dialogue': {
                const count = countWords(plainText(el.text))
                words += count
                dialogueWords += count
                if (currentScene) currentScene.words += count
                const info = characterMap.get(currentCharacter)
                if (info) info.words += count
                break
            }
            case 'action':
            case 'parenthetical':
            case 'transition':
            case 'centered':
            case 'lyric': {
                const count = countWords(plainText(el.text))
                words += count
                if (currentScene) currentScene.words += count
                break
            }
        }
    }

    const characters = Array.from(characterMap.values())
    characters.forEach(item => item.scenes = characterScenes.get(item.name)?.size || 0)
    // 戏份多的排前面
    characters.sort((a, b) => b.lines - a.lines || a.firstLine - b.firstLine)

    const locationMap = new Map<string, number>()
    const intExtCount: Record<string, number> = {}
    const timeCount: Record<string, number> = {}
    scenes.forEach(scene => {
        if (scene.location) locationMap.set(scene.location, (locationMap.get(scene.location) || 0) + 1)
        if (scene.intExt) intExtCount[scene.intExt] = (intExtCount[scene.intExt] || 0) + 1
        if (scene.time) timeCount[scene.time] = (timeCount[scene.time] || 0) + 1
    })
    const locations = Array.from(locationMap.entries())
        .map(([name, count]) => ({name, count}))
        .sort((a, b) => b.count - a.count)

    return {words, dialogueWords, scenes, characters, outline, locations, intExtCount, timeCount}
}


/* ---------------- 排版与分页 ---------------- */

export interface SPDialogueBlock {
    character: SPElement
    items: SPElement[]      // 括号与台词
}

export type SPBlock =
    | { kind: 'element', el: SPElement, line: number, gap: boolean }
    | { kind: 'dialogue', dialogue: SPDialogueBlock, line: number, gap: boolean }
    | { kind: 'dual', left: SPDialogueBlock, right: SPDialogueBlock, line: number, gap: boolean }

export interface SPPageItem {
    block: SPBlock
    gap: boolean            // 在本页中是否需要上方空行
}

export interface SPPage {
    number: number
    items: SPPageItem[]
}

/**
 * 页面版式（与 ScreenplayPages 中的 CSS 保持一致）
 * A4 794×1123px，上下右 96px、左 144px，字号 15px、行高 24px
 * 宽度单位为 em：汉字 1，西文约 0.6
 */
export const SP_LAYOUT = {
    pageLines: 38,
    actionEm: 36,
    dialogueEm: 22,
    parenEm: 13,
    dualDialogueEm: 17,
    dualParenEm: 11,
}

const WIDE_CHAR_RE = /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6\u3000-\u303f]/

// 估算文字宽度（em）
function textWidth(text: string): number {
    let width = 0
    for (const ch of text) {
        width += (WIDE_CHAR_RE.test(ch) || (ch.codePointAt(0) || 0) > 0xffff) ? 1 : 0.6
    }
    return width
}

// 估算文字在指定宽度下占的行数
function lineCount(text: string, widthEm: number): number {
    return text.split('\n').reduce((sum, part) => {
        return sum + Math.max(1, Math.ceil(textWidth(plainText(part)) / (widthEm * 0.96)))
    }, 0)
}

/** 把元素组合成排版块：对白合并、双人对白并排、按选项过滤辅助内容 */
export function buildBlocks(elements: SPElement[], showNotes: boolean): (SPBlock | 'page_break')[] {
    const blocks: (SPBlock | 'page_break')[] = []
    let current: SPDialogueBlock | null = null
    let prevType: SPElementType | null = null

    for (const el of elements) {
        if (el.type === 'page_break') {
            current = null
            blocks.push('page_break')
            prevType = null
            continue
        }
        if (!showNotes && (el.type === 'note' || el.type === 'section' || el.type === 'synopsis')) {
            continue
        }
        if (el.type === 'character') {
            const dialogue: SPDialogueBlock = {character: el, items: []}
            const last = blocks[blocks.length - 1]
            if (el.dual && last && last !== 'page_break' && last.kind === 'dialogue') {
                blocks[blocks.length - 1] = {kind: 'dual', left: last.dialogue, right: dialogue, line: last.line, gap: true}
            } else {
                blocks.push({kind: 'dialogue', dialogue, line: el.line, gap: true})
            }
            current = dialogue
            prevType = 'character'
            continue
        }
        if ((el.type === 'parenthetical' || el.type === 'dialogue') && current) {
            current.items.push(el)
            prevType = el.type
            continue
        }
        current = null
        // 同类连续行（动作、歌词、备注）在源文本中没有空行时紧挨着排
        const sameRun = prevType === el.type && (el.type === 'action' || el.type === 'lyric' || el.type === 'note')
        const gap = el.type === 'parenthetical' || el.type === 'dialogue' ? el.gap : (sameRun ? el.gap : true)
        blocks.push({kind: 'element', el, line: el.line, gap})
        prevType = el.type
    }
    return blocks
}

// 对白块高度
function dialogueLines(block: SPDialogueBlock, dialogueEm: number, parenEm: number): number {
    return 1 + block.items.reduce((sum, item) => {
        return sum + lineCount(item.text, item.type === 'parenthetical' ? parenEm : dialogueEm)
    }, 0)
}

// 排版块高度（不含上方空行）
function blockLines(block: SPBlock): number {
    if (block.kind === 'dialogue') {
        return dialogueLines(block.dialogue, SP_LAYOUT.dialogueEm, SP_LAYOUT.parenEm)
    }
    if (block.kind === 'dual') {
        return Math.max(
            dialogueLines(block.left, SP_LAYOUT.dualDialogueEm, SP_LAYOUT.dualParenEm),
            dialogueLines(block.right, SP_LAYOUT.dualDialogueEm, SP_LAYOUT.dualParenEm),
        )
    }
    return lineCount(block.el.text || ' ', SP_LAYOUT.actionEm)
}

/** 按 A4 页面估算分页 */
export function paginate(blocks: (SPBlock | 'page_break')[]): SPPage[] {
    const pages: SPPage[] = [{number: 1, items: []}]
    let used = 0
    const newPage = () => {
        pages.push({number: pages.length + 1, items: []})
        used = 0
    }

    blocks.forEach((block, index) => {
        if (block === 'page_break') {
            if (used > 0) newPage()
            return
        }
        const height = blockLines(block)
        let gapLines = used > 0 && block.gap ? 1 : 0
        let need = gapLines + height
        // 场景标题和分幕不留在页尾：至少带上后面两行
        if (block.kind === 'element' && (block.el.type === 'scene' || block.el.type === 'section')) {
            const next = blocks[index + 1]
            const nextHeight = next && next !== 'page_break' ? Math.min(blockLines(next), 2) + 1 : 0
            if (used > 0 && used + need + nextHeight > SP_LAYOUT.pageLines) {
                newPage()
                gapLines = 0
                need = height
            }
        }
        if (used > 0 && used + need > SP_LAYOUT.pageLines) {
            newPage()
            gapLines = 0
            need = height
        }
        pages[pages.length - 1].items.push({block, gap: gapLines > 0})
        used += need
    })

    if (pages.length > 1 && pages[pages.length - 1].items.length === 0) {
        pages.pop()
    }
    return pages
}


/* ---------------- 行内格式与编辑器着色 ---------------- */

export function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

/** 行内格式：粗体、斜体、下划线、行内备注 */
export function formatInline(text: string, showNotes: boolean): string {
    let html = escapeHtml(text)
    html = html.replace(/\[\[([\s\S]*?)\]\]/g, (_, note) => showNotes ? `<span class="sp-inline-note">${note}</span>` : '')
    html = html.replace(/\\\*/g, '&#42;').replace(/\\_/g, '&#95;')
    html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>')
    html = html.replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<u>$2</u>')
    return html
}

/** 编辑器着色层 HTML：每行一个 span，便于按行定位 */
export function highlightSource(result: SPParseResult): string {
    const {lines, lineInfo} = result
    const out: string[] = new Array(lines.length)
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const info = lineInfo[i] || {type: 'blank'}
        if (!line) {
            // 零宽字符保证空行也有可定位的盒子
            out[i] = `<span class="hl-blank">\u200b</span>`
            continue
        }
        let inner: string
        if (info.nameEnd !== undefined) {
            inner = `<span class="hl-name">${escapeHtml(line.slice(0, info.nameEnd))}</span>${highlightInline(line.slice(info.nameEnd))}`
        } else if (info.type === 'boneyard') {
            inner = escapeHtml(line)
        } else {
            inner = highlightInline(line)
        }
        const colonClass = info.nameEnd !== undefined ? ' hl-colon' : ''
        out[i] = `<span class="hl-${info.type}${colonClass}">${inner}</span>`
    }
    // 末尾补一个空格，保证最后的换行有高度
    return out.join('\n') + '\n '
}

// 着色层里的行内备注
function highlightInline(text: string): string {
    return escapeHtml(text).replace(/\[\[([\s\S]*?)\]\]/g, '<span class="hl-inline-note">[[$1]]</span>')
}


/* ---------------- 导入导出 ---------------- */

export interface SPTitlePage {
    title?: string
    author?: string
    contact?: string
    genre?: string
    logline?: string
}

/** 导出为 Fountain 文本（含标题页） */
export function toFountain(meta: SPTitlePage, content: string): string {
    const head: string[] = []
    if (meta.title) head.push(`Title: ${meta.title}`)
    if (meta.author) {
        head.push('Credit: 编剧')
        head.push(`Author: ${meta.author}`)
    }
    if (meta.genre) head.push(`Genre: ${meta.genre}`)
    if (meta.logline) head.push(`Logline: ${meta.logline}`)
    if (meta.contact) head.push(`Contact: ${meta.contact}`)
    head.push(`Draft date: ${new Date().toLocaleDateString('zh-CN')}`)
    return head.join('\n') + '\n\n' + (content || '')
}

// 标题页可识别的字段
const TITLE_KEYS: Record<string, keyof SPTitlePage> = {
    'title': 'title', '剧名': 'title', '标题': 'title',
    'author': 'author', 'authors': 'author', '编剧': 'author', '作者': 'author',
    'contact': 'contact', '联系方式': 'contact', '联系': 'contact',
    'genre': 'genre', '类型': 'genre',
    'logline': 'logline', '梗概': 'logline',
}
const TITLE_IGNORE_KEYS = ['credit', 'source', 'draft date', 'date', 'notes', 'copyright', 'revision']

/** 解析导入的 Fountain / 纯文本，拆出标题页 */
export function parseFountainFile(text: string): { meta: SPTitlePage, content: string } {
    const normalized = (text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
    const lines = normalized.split('\n')
    const meta: SPTitlePage = {}
    let index = 0
    let lastKey: keyof SPTitlePage | null = null
    let matched = false
    for (; index < lines.length; index++) {
        const line = lines[index]
        if (!line.trim()) break
        const m = line.match(/^([^:：]{1,20})[:：]\s*(.*)$/)
        if (m) {
            const key = m[1].trim().toLowerCase()
            if (TITLE_KEYS[key]) {
                lastKey = TITLE_KEYS[key]
                meta[lastKey] = m[2].trim()
                matched = true
                continue
            }
            if (TITLE_IGNORE_KEYS.includes(key)) {
                lastKey = null
                matched = true
                continue
            }
        }
        // 缩进的续行
        if (matched && /^(\s{2,}|\t)/.test(line)) {
            if (lastKey) meta[lastKey] = [meta[lastKey], line.trim()].filter(Boolean).join(' ')
            continue
        }
        // 第一段不是标题页
        matched = false
        break
    }
    if (!matched) {
        return {meta: {}, content: normalized}
    }
    return {meta, content: lines.slice(index).join('\n').replace(/^\n+/, '')}
}
