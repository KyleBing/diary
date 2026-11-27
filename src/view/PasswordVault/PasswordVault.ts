// 密码条目（列表接口不返回明文密码）
export interface PasswordVaultEntity {
    id: number,
    name: string,
    website: string,
    username: string,
    group_name: string,
    note: string,
    has_password: boolean,
    date_create: string,
    date_modify: string,
}

// 详情接口返回解密后的密码
export interface PasswordVaultDetailEntity extends PasswordVaultEntity {
    password: string
}

// 批量揭密接口仅返回 id + 明文密码
export interface PasswordVaultRevealItem {
    id: number
    password: string
}

// 新增 / 修改提交的数据；修改时不传 password 表示保留原密码
export interface PasswordVaultForm {
    id?: number,
    name: string,
    website: string,
    username: string,
    password?: string,
    group_name: string,
    note: string,
}

// 批量导入结果
export interface PasswordVaultImportResult {
    imported: number
    skipped: number
}

// 解析 CSV 一行（支持双引号包裹、"" 转义）
function parseCsvLine(line: string): string[] {
    const cells: string[] = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
        const char = line[i]
        if (inQuotes) {
            if (char === '"') {
                if (line[i + 1] === '"') {
                    current += '"'
                    i++
                } else {
                    inQuotes = false
                }
            } else {
                current += char
            }
            continue
        }
        if (char === '"') {
            inQuotes = true
            continue
        }
        if (char === ',') {
            cells.push(current)
            current = ''
            continue
        }
        current += char
    }
    cells.push(current)
    return cells
}

// 从网址推导展示名：优先 hostname，否则截取原文
function nameFromWebsite(website: string): string {
    const value = website.trim()
    if (!value) return '未命名'
    try {
        const withProtocol = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`
        const host = new URL(withProtocol).hostname
        return host.replace(/^www\./i, '') || value.slice(0, 100)
    } catch {
        return value.slice(0, 100)
    }
}

/**
 * 解析 Google / Chrome 密码管理器导出的 CSV
 * 表头一般为：name,url,username,password,note
 */
export function parseGooglePasswordCsv(text: string): PasswordVaultForm[] {
    const content = text.replace(/^\uFEFF/, '').trim()
    if (!content) return []
    const lines = content.split(/\r?\n/).filter(line => line.trim().length > 0)
    if (lines.length < 2) return []

    const header = parseCsvLine(lines[0]).map(cell => cell.trim().toLowerCase())
    const indexOf = (names: string[]) => names.reduce((found, name) => found >= 0 ? found : header.indexOf(name), -1)
    const nameIdx = indexOf(['name', 'title', '名称'])
    const urlIdx = indexOf(['url', 'website', 'uri', '网址'])
    const usernameIdx = indexOf(['username', 'user', 'login', '账号', '用户名'])
    const passwordIdx = indexOf(['password', '密码'])
    const noteIdx = indexOf(['note', 'notes', '备注'])
    if (urlIdx < 0 && nameIdx < 0) return []

    const list: PasswordVaultForm[] = []
    for (let i = 1; i < lines.length; i++) {
        const cells = parseCsvLine(lines[i])
        const website = (urlIdx >= 0 ? cells[urlIdx] : '')?.trim() || ''
        const username = (usernameIdx >= 0 ? cells[usernameIdx] : '')?.trim() || ''
        const password = (passwordIdx >= 0 ? cells[passwordIdx] : '') || ''
        const note = (noteIdx >= 0 ? cells[noteIdx] : '')?.trim() || ''
        let name = (nameIdx >= 0 ? cells[nameIdx] : '')?.trim() || ''
        if (!name) name = nameFromWebsite(website)
        // 名称、账号、密码、网址都空则跳过
        if (!name && !website && !username && !password) continue
        list.push({
            name: name.slice(0, 100) || '未命名',
            website: website.slice(0, 500),
            username: username.slice(0, 200),
            password: password.slice(0, 500),
            group_name: '',
            note: note.slice(0, 2000),
        })
    }
    return list
}
