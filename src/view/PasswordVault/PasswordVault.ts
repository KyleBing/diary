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
