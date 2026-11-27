import request  from '../request.ts'
import {PasswordVaultForm} from "@/view/PasswordVault/PasswordVault.ts";

export default {
    list()  { return request('get'   , null, null, 'password-vault/list')}  ,
    detail(params: {id: number})  { return request('get'   , params, null, 'password-vault/detail')}  ,
    // 批量解密当前用户全部已存密码，返回 [{ id, password }, ...]
    revealAll()  { return request('get'   , null, null, 'password-vault/reveal-all')}  ,
    add(requestData: PasswordVaultForm)  { return request('post'  , null, requestData, 'password-vault/add')}  ,
    // 批量导入（如 Google 密码 CSV 解析结果）
    importBatch(requestData: {items: PasswordVaultForm[], group_name?: string})  {
        return request('post', null, requestData, 'password-vault/import')
    },
    modify(requestData: PasswordVaultForm)  { return request('put'   , null, requestData, 'password-vault/modify')}  ,
    // 批量改分组；group_name 为空表示未分组
    batchGroup(requestData: {ids: number[], group_name: string})  {
        return request('put', null, requestData, 'password-vault/batch-group')
    },
    delete(requestData: {id: number})  { return request('delete', null, requestData, 'password-vault/delete')}  ,
    // 批量删除
    batchDelete(requestData: {ids: number[]})  {
        return request('delete', null, requestData, 'password-vault/batch-delete')
    },
}
