import request  from '../request.ts'
import {UserProfileEntity, UserRegisterEntity} from "../entity/User.ts";

export default {
    login(requestData: {email: string, password: string, client?: string, device_name?: string}) { return request('post', {}, requestData, 'user/login')},
    register(requestData: UserRegisterEntity)      { return request('post', {}, requestData, 'user/register')}       ,
    changePassword(requestData: {password: string}){ return request('put' , {}, requestData, 'user/change-password')},
    setProfile(requestData: UserProfileEntity)    { return request('put' , {}, requestData, 'user/set-profile')},
    // 注销账户
    destroyAccount()    { return request('delete' , {}, null, 'user/destroy-account')},
    // 登录设备
    listSessions()      { return request('get', {}, null, 'user/sessions')},
    revokeSession(requestData: {id: number}) { return request('delete', {}, requestData, 'user/sessions')},
    // 批量清除未知设备（无 client / device_name）
    revokeUnknownSessions() { return request('delete', {}, null, 'user/sessions/unknown')},

    // 获取头像
    getAvatar(params: {email: string})         { return request('get', params, null, 'user/avatar')}          ,

    // 重发邮箱验证
    resendVerify(requestData: {email: string}) { return request('post', {}, requestData, 'user/resend-verify')},
    // 找回密码：发送重置邮件
    forgot(requestData: {email: string})       { return request('post', {}, requestData, 'user/forgot')},
}

