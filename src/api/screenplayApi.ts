import request  from '../request.ts'
import {ScreenplayForm} from "@/view/Screenplay/Screenplay.ts";

export default {
    list()  { return request('get'   , null, null, 'screenplay/list')}  ,
    detail(params: {id: number})  { return request('get'   , params, null, 'screenplay/detail')}  ,
    add(requestData: ScreenplayForm)  { return request('post'  , null, requestData, 'screenplay/add')}  ,
    // 复制一份，剧名追加「副本」
    duplicate(requestData: {id: number})  { return request('post'  , null, requestData, 'screenplay/duplicate')}  ,
    modify(requestData: ScreenplayForm)  { return request('put'   , null, requestData, 'screenplay/modify')}  ,
    delete(requestData: {id: number})  { return request('delete', null, requestData, 'screenplay/delete')}  ,
}
