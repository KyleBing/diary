import request  from '../request.ts'
import {PasswordVaultForm} from "@/view/PasswordVault/PasswordVault.ts";

export default {
    list()  { return request('get'   , null, null, 'password-vault/list')}  ,
    detail(params: {id: number})  { return request('get'   , params, null, 'password-vault/detail')}  ,
    add(requestData: PasswordVaultForm)  { return request('post'  , null, requestData, 'password-vault/add')}  ,
    modify(requestData: PasswordVaultForm)  { return request('put'   , null, requestData, 'password-vault/modify')}  ,
    delete(requestData: {id: number})  { return request('delete', null, requestData, 'password-vault/delete')}  ,
}
