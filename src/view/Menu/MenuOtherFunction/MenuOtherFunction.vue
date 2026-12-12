<template>
    <MenuPanelContainer>
        <div class="menu-section">
            <div class="menu-section-title">编辑偏好</div>
            <div class="menu-section-content">
                <div class="toggle-input-group">
                    <label for="redirect-after-save">保存后跳转详情</label>
                    <div class="toggle-input-wrapper">
                        <input
                            id="redirect-after-save"
                            type="checkbox"
                            :checked="isRedirectToDetailAfterSave"
                            :disabled="isSavingRedirectPref"
                            @change="toggleRedirectAfterSave"
                        >
                        <label class="switch dark" for="redirect-after-save"></label>
                    </div>
                </div>
                <div class="desc">关闭时保存后留在编辑页；开启则保存成功后进入详情。</div>
            </div>
        </div>
        <div class="menu-section">
            <div class="menu-section-title">密码</div>
            <div class="menu-section-subtitle"></div>
            <div class="menu-section-content">
                <div class="btn-list">
                    <div class="btn btn-active" @click="goToChangePassword">修改密码</div>
                    <!--                   <div class="btn btn-active" @click="goToChangePassword">找回密码</div>-->
                </div>

                <div class="desc">忘记密码时，请联系系统管理员重置密码。</div>
            </div>
        </div>
        <div class="menu-section">
            <div class="menu-section-title">登录设备</div>
            <div class="menu-section-content">
                <div class="desc">查看各端登录时间与最后使用时间，并可远程退出某一设备。</div>
                <div v-if="sessionsLoading && !sessions.length" class="desc">正在加载…</div>
                <div v-else-if="!sessions.length" class="desc">{{ sessionsError || '暂无登录设备' }}</div>
                <div v-else class="session-list">
                    <div class="session-card" v-for="item in sessions" :key="item.id">
                        <div class="session-card-head">
                            <div class="session-name">{{ sessionTitle(item) }}</div>
                            <div class="session-badges">
                                <span class="session-badge" v-if="item.current">本机</span>
                                <span class="session-badge muted" v-if="item.long_lived">长期</span>
                            </div>
                        </div>
                        <div class="session-meta" v-if="sessionPlatform(item)">{{ sessionPlatform(item) }}</div>
                        <div class="session-meta" v-if="item.created_at">登录 {{ item.created_at }}</div>
                        <div class="session-meta" v-if="item.last_used_at">最近 {{ item.last_used_at }}</div>
                        <div class="session-meta" v-if="!item.long_lived && item.expires_at">到期 {{ item.expires_at }}</div>
                        <div class="btn-list">
                            <div class="btn btn-active"
                                 :class="{disabled: revokingId === item.id}"
                                 @click="askRevokeSession($event, item)">{{ item.current ? '退出本机' : '退出此设备' }}</div>
                        </div>
                    </div>
                </div>
                <div class="desc" v-if="sessionsError && sessions.length">{{ sessionsError }}</div>
            </div>
        </div>
        <ConfirmNearToast
            v-model="confirmShow"
            :title="confirmTitle"
            :x="confirmPos.x"
            :y="confirmPos.y"
            @confirm="onConfirmRevoke"
        />
        <div class="menu-section">
            <div class="menu-section-title">导出日记</div>
            <div class="menu-section-content">

                <div class="description">

                    <div class="description-item">
                        <div class="description-item-title">基于现有筛选条件导出日记内容到指定格式的文件。</div>
                    </div>

                    <div class="filter-wrapper">
                        <div class="description-item">
                            <div class="description-item-title">日记类别：</div>
                            <div class="description-item-content">
                                <ExportCategorySelector />
                            </div>
                        </div>
                        <div class="description-item" v-if="projectStore.keywords.length > 0">
                            <div class="description-item-title">关键字：</div>
                            <div class="description-item-content">
                                <span v-for="keyword in projectStore.keywords" :key="keyword">“{{ keyword }}”</span>
                            </div>
                        </div>
                        <div class="description-item">
                            <div class="description-item-title">时间区间：</div>
                            <div class="description-item-content">
                                <DatePicker
                                    locale="zh"
                                    v-model="exportTimeRange"
                                    mode="date"
                                    is-range
                                    :popover="exportPopoverOptions"
                                >
                                    <template #default="{ togglePopover }">
                                        <div class="export-datetime" @click="() => togglePopover()">
                                            <div class="value">
                                                {{ exportTimeRange?.start ? dateFormatter(exportTimeRange.start, 'yyyy-MM-dd') : '—' }}
                                                ~
                                                {{ exportTimeRange?.end ? dateFormatter(exportTimeRange.end, 'yyyy-MM-dd') : '—' }}
                                            </div>
                                        </div>
                                    </template>
                                    <template #footer>
                                        <div class="p-2 pt-0"></div>
                                    </template>
                                </DatePicker>
                            </div>
                    </div>


                    </div>
                    <div class="description-item" v-if="projectStore.isFilterShared">
                        <div class="description-item-title">是否筛选共享日记：</div>
                        <div class="description-item-content">
                            <span v-if="projectStore.isFilterShared">是</span>
                        </div>
                    </div>
                </div>
                <div class="btn-list">
                    <div class="btn btn-active" @click="exportDiary('csv')">csv</div>
                    <div class="btn btn-active" @click="exportDiary('json')">json</div>
                    <div class="btn btn-active" @click="exportDiary('text')">txt</div>
                    <div class="btn btn-active" @click="exportDiary('sql')">sql</div>
                </div>
            </div>
            <div class="desc" v-if="isDownloadingContent">导出中，请耐心等待，勿进行其它操作...</div>
        </div>
        <div class="menu-section">
            <div class="menu-section-title">再见</div>
            <div class="menu-section-subtitle">清空日记内容</div>
            <div class="menu-section-content">
                <div class="btn-list">
                    <div class="btn btn-active" @click="clearDiary">清空日记 ？</div>
                    <div class="btn btn-active" @click="destroyAccount">注销账号 ？</div>
                </div>
            </div>
            <div class="desc" v-if="isDownloadingContent">导出中，请耐心等待，勿进行其它操作...</div>
        </div>
    </MenuPanelContainer>
</template>

<script lang="ts" setup>
import {computed, onMounted, ref, watch} from "vue";
import {useProjectStore} from "@/pinia/useProjectStore";
import {useUserConfigStore} from "@/pinia/useUserConfigStore";
import {useRouter} from "vue-router";
import {WeatherMap} from "@/entity/Weather";
import {
    dateFormatter,
    deleteAuthorization,
    formatDiaryDateRangeLabel,
    getAuthorization,
    getDiaryConfigFromLocalStorage,
    popMessage,
    setDiaryConfig
} from "@/utility";
import {EntityDiaryFromServer, DiarySearchParams} from "@/view/DiaryList/Diary";
import diaryApi from "@/api/diaryApi.js";
import userApi from "@/api/userApi.ts";
import MenuPanelContainer from "@/framework/MenuPanelContainer.vue";
import {useStatisticStore} from "@/pinia/useStatisticStore";
import Moment from "moment";
import {DatePicker} from "v-calendar";
import ExportCategorySelector from "@/view/Menu/MenuOtherFunction/ExportCategorySelector.vue";
import ConfirmNearToast from "@/view/SiteData/ConfirmNearToast.vue";
import {storeToRefs} from "pinia";

type LoginSession = {
    id: number
    client?: string
    device_name?: string
    ip?: string
    long_lived?: boolean
    created_at?: string
    last_used_at?: string
    expires_at?: string | null
    current?: boolean
}

const projectStore = useProjectStore()
const userConfigStore = useUserConfigStore()
const router = useRouter()
const statisticStore = useStatisticStore()
const isDownloadingContent = ref(false)
const isSavingRedirectPref = ref(false)
const {isRedirectToDetailAfterSave} = storeToRefs(userConfigStore)
const sessions = ref<LoginSession[]>([])
const sessionsLoading = ref(false)
const sessionsError = ref('')
const revokingId = ref<number | null>(null)
const confirmShow = ref(false)
const confirmTitle = ref('确定退出该设备？')
const confirmPos = ref({x: 0, y: 0})
const pendingRevoke = ref<LoginSession | null>(null)

type ExportRange = { start: Date, end: Date } | null
const exportTimeRange = ref<ExportRange>(null)
const exportPopoverOptions = ref({
    visibility: 'click' as const,
    placement: 'bottom' as const,
    autoHide: true,
    showDelay: 0,
    hideDelay: 0,
})

onMounted(() => {
    // 初始化：从 store（本地持久化的）时间区间恢复到选择器
    if (projectStore.dateFilterTimeStart && projectStore.dateFilterTimeEnd) {
        const start = Moment(projectStore.dateFilterTimeStart, 'YYYY-MM-DD HH:mm:ss', true)
        const end = Moment(projectStore.dateFilterTimeEnd, 'YYYY-MM-DD HH:mm:ss', true)
        if (start.isValid() && end.isValid()) {
            exportTimeRange.value = { start: start.toDate(), end: end.toDate() }
        }
    }
    userConfigStore.fetchConfig().catch(() => {})
    loadSessions()
})

function sessionClientLabel(client?: string) {
    const map: Record<string, string> = {
        'diary-vue': '日记网页',
        'diary-ios': '日记 iOS',
        'ios-wubi-manager': '注册管理',
        'wubi86-ios': 'iOS 输入法',
        'wubi86-macos': 'macOS 输入法',
        'wubi86-windows': 'Windows 输入法',
        'wubi86-android': 'Android 输入法',
        'wubi-dict-editor': '码表助手',
    }
    const key = String(client || '').trim()
    return map[key] || key
}

function sessionTitle(item: LoginSession) {
    const name = String(item.device_name || '').trim()
    if (name) return name
    return sessionClientLabel(item.client) || '未知设备'
}

function sessionPlatform(item: LoginSession) {
    const parts: string[] = []
    const client = sessionClientLabel(item.client)
    const title = sessionTitle(item)
    if (client && client !== title) parts.push(client)
    const ip = String(item.ip || '').trim()
    if (ip) parts.push(ip)
    return parts.join(' · ')
}

function loadSessions() {
    if (!getAuthorization()?.token) {
        sessions.value = []
        return
    }
    sessionsLoading.value = true
    sessionsError.value = ''
    userApi.listSessions()
        .then(res => {
            const list = res?.data?.list
            sessions.value = Array.isArray(list) ? list : []
        })
        .catch(err => {
            sessionsError.value = err?.message || '获取登录设备失败'
            sessions.value = []
        })
        .finally(() => {
            sessionsLoading.value = false
        })
}

function askRevokeSession(event: MouseEvent, item: LoginSession) {
    if (!item?.id || revokingId.value) return
    const label = sessionTitle(item)
    confirmTitle.value = item.current ? `确定退出本机「${label}」？` : `确定退出「${label}」？`
    confirmPos.value = {x: event.clientX, y: event.clientY}
    pendingRevoke.value = item
    confirmShow.value = true
}

function onConfirmRevoke() {
    const item = pendingRevoke.value
    pendingRevoke.value = null
    if (!item) return
    doRevokeSession(item)
}

function doRevokeSession(item: LoginSession) {
    if (!item?.id || revokingId.value) return
    const isCurrent = !!item.current
    revokingId.value = item.id
    userApi.revokeSession({id: item.id})
        .then(res => {
            popMessage('success', res?.message || '已退出该设备', null, 2)
            if (isCurrent) {
                deleteAuthorization()
                projectStore.isMenuShowed = false
                router.push({name: 'Login'})
                return
            }
            loadSessions()
        })
        .catch(err => {
            popMessage('danger', err?.message || '退出失败', null, 2)
        })
        .finally(() => {
            if (revokingId.value === item.id) revokingId.value = null
        })
}

// 切换：保存后是否跳转详情
async function toggleRedirectAfterSave(event: Event) {
    const checked = (event.target as HTMLInputElement).checked
    isSavingRedirectPref.value = true
    try {
        await userConfigStore.saveConfigJson({isRedirectToDetailAfterSave: checked})
    } catch (err) {
        popMessage('danger', err instanceof Error ? err.message : '保存用户配置失败', null, 1)
    } finally {
        isSavingRedirectPref.value = false
    }
}

watch(exportTimeRange, (newValue) => {
    if (newValue) {
        projectStore.dateFilterTimeStart = Moment(newValue.start).startOf('day').format('YYYY-MM-DD HH:mm:ss')
        projectStore.dateFilterTimeEnd = Moment(newValue.end).endOf('day').format('YYYY-MM-DD HH:mm:ss')
    } else {
        projectStore.dateFilterTimeStart = ''
        projectStore.dateFilterTimeEnd = ''
    }
    const diaryConfig = getDiaryConfigFromLocalStorage()
    diaryConfig.dateFilterTimeStart = projectStore.dateFilterTimeStart
    diaryConfig.dateFilterTimeEnd = projectStore.dateFilterTimeEnd
    setDiaryConfig(diaryConfig)
}, {deep: true})

function clearDiary() {
    projectStore.isMenuShowed = false
    router.push({name: 'RemoveAllYourDiary'})
}

function destroyAccount() {
    projectStore.isMenuShowed = false
    router.push({name: 'DestroyAccount'})
}

function goToChangePassword() {
    projectStore.isMenuShowed = false
    router.push({name: 'ChangePassword'})
}

function getFilterConditionsForFileName(): string {
    const conditions: string[] = []

    // 类别筛选
    if (projectStore.filteredCategories.length === 0) {
        // 如果为空，表示选择了全部类别
        conditions.push('全部类别')
    } else {
        // 检查是否选择了所有类别
        const allCategoryNames = statisticStore.categoryAll.map(cat => cat.name_en)
        const isAllSelected = projectStore.filteredCategories.length === allCategoryNames.length &&
            projectStore.filteredCategories.every(cat => allCategoryNames.includes(cat))

        if (isAllSelected) {
            conditions.push('全部类别')
        } else {
            const categoryNames = projectStore.filteredCategories
                .map(cat => statisticStore.categoryNameMap.get(cat) || cat)
                .join('+')
            conditions.push(`${categoryNames}`)
        }
    }

    // 关键字
    if (projectStore.keywords.length > 0) {
        const keywords = projectStore.keywords.join('+')
        conditions.push(`${keywords}`)
    }

    // 时间筛选（与导航栏一致的日期区间）
    const rangeLabel = formatDiaryDateRangeLabel(projectStore.dateFilterTimeStart, projectStore.dateFilterTimeEnd)
    if (rangeLabel) {
        const safe = rangeLabel.replace(/[<>:"/\\|?*]/g, '_')
        conditions.push(safe)
    }

    // 共享筛选
    if (projectStore.isFilterShared) {
        conditions.push('仅共享')
    }

    return conditions.length > 0 ? `-${conditions.join('-')}` : ''
}

function exportDiary(fileFormat: string) {
    isDownloadingContent.value = true
    // Build params same as list params
    const exportParams: DiarySearchParams = {
        keywords: JSON.stringify(projectStore.keywords),
        pageNo: 1,
        pageSize: 100,
        categories: JSON.stringify(projectStore.filteredCategories),
        filterShared: (projectStore.isFilterShared ? 1 : 0) as 0 | 1,
        timeStart: projectStore.dateFilterTimeStart || undefined,
        timeEnd: projectStore.dateFilterTimeEnd || undefined,
    }
    diaryApi
        .export(exportParams)
        .then(res => {
            isDownloadingContent.value = false
            let diaryList = res.data
            const filterConditions = getFilterConditionsForFileName()
            let fileName = `日记导出-${getAuthorization()?.nickname}${filterConditions}-${dateFormatter(new Date(), 'yyyy-MM-dd_hhmmss')}`

            if (diaryList.length > 0) {
                switch (fileFormat) {
                    case 'csv':
                        downloadFile(`${fileName}.csv`, getCVSData(diaryList))
                        break;
                    case 'json':
                        downloadFile(`${fileName}.json`, JSON.stringify(diaryList))
                        break;
                    case 'text':
                        downloadFile(`${fileName}.txt`, getTextData(diaryList))
                        break;
                    case 'sql':
                        downloadFile(`${fileName}.sql`, getSqlData(diaryList))
                        break;
                }
            } else {
                popMessage('warning', '日记为空')
            }
        })
}

function getSqlData(diaryList: EntityDiaryFromServer[]) {
    let finalData = ''
    diaryList.forEach(diary => {
        let date = dateFormatter(new Date(diary.date))
        let dateModify = dateFormatter(new Date(diary.date_modify))
        let dateCreate = dateFormatter(new Date(diary.date_create))
        let category = statisticStore.categoryNameMap.get(diary.category)
        const uid = getAuthorization()?.uid ?? 0
        finalData =
            finalData.concat(`
INSERT INTO
diaryList(id, date, date_create, date_modify, category, is_markdown, is_public, temperature, temperature_outside, title, content, uid)
VALUES (${diary.id}, '${date}','${dateCreate}','${dateModify}','${category}',${diary.is_markdown},${diary.is_public},${diary.temperature},${diary.temperature_outside}, '${diary.title}', '${diary.content}',${uid});\n`)
    })
    return finalData
}

function getCVSData(diaryList: EntityDiaryFromServer[]) {
    let finalData = 'ID,日期,编辑时间,创建时间,类别,天气,身处温度,外界气温,Markdown,标题,内容\n'
    diaryList.forEach(diary => {
        let date = dateFormatter(new Date(diary.date))
        let dateModify = dateFormatter(new Date(diary.date_modify))
        let dateCreate = dateFormatter(new Date(diary.date_create))
        let is_markdown = diary.is_markdown === 0 ? '否' : '是'
        let temperature = diary.temperature === -273 ? '' : `${diary.temperature}℃`
        let temperature_outside = diary.temperature_outside === -273 ? '' : `${diary.temperature_outside}℃`
        let weather = WeatherMap.get(diary.weather)
        let category = statisticStore.categoryNameMap.get(diary.category)
        let content = diary.content.replace(/\"/g, '\"')
        finalData =
            finalData.concat(`${diary.id},${date},${dateModify},${dateCreate},${category},${weather},${temperature},${temperature_outside},${is_markdown},${diary.title},"${content}"\n`)
    })
    return finalData
}

function getTextData(diaryList: EntityDiaryFromServer[]) {
    let finalData = `※※※※※※※※※※※※※※※※※※※※※※※※※※※※

    导出日期：${dateFormatter(new Date())}
    用　　户：${getAuthorization()?.nickname}
    总　　计：${diaryList.length} 条
    Email：${getAuthorization()?.email}
    UID：${getAuthorization()?.uid}

※※※※※※※※※※※※※※※※※※※※※※※※※※※※
\n\n\n\n`
    diaryList.forEach(diary => {
        let date = dateFormatter(new Date(diary.date))
        let dateModify = dateFormatter(new Date(diary.date_modify))
        let dateCreate = dateFormatter(new Date(diary.date_create))
        let is_markdown = diary.is_markdown === 0 ? '否' : '是'
        let temperature = diary.temperature === -273 ? '' : `${diary.temperature}℃`
        let temperature_outside = diary.temperature_outside === -273 ? '' : `${diary.temperature_outside}℃`
        let weather = WeatherMap.get(diary.weather)
        let category = statisticStore.categoryNameMap.get(diary.category)
        finalData =
            finalData.concat(`=== ${diary.id} =====================\n
日　　期：${date}
编辑日期：${dateModify}
创建日期：${dateCreate}
类　　别：${category}
天　　气：${weather}
身处温度：${temperature}
室外温度：${temperature_outside}
MarkDown：${is_markdown}
标　　题：${diary.title}
内　　容：${diary.content}
\n`)
    })
    return finalData
}

function downloadFile(fileName: string, data: any) { // 下载文件
    let aLink = document.createElement('a')
    let blob = new Blob([data]); //new Blob([content])
    let evt = document.createEvent("HTMLEvents")
    evt.initEvent("click", true, true); //initEvent 不加后两个参数在FF下会报错  事件类型，是否冒泡，是否阻止浏览器的默认行为
    aLink.download = fileName
    aLink.href = URL.createObjectURL(blob)
    aLink.click()
}
</script>

<style scoped lang="scss">
@use "../../../scss/plugin" as *;

.filter-wrapper{
    border: 1px solid $color-border-menu;
    padding: 8px 10px;
    border-radius: 5px;
}

.description{
    font-size: 12px;
    color: #666;
    margin-bottom: 10px;
}
.description-item{
    font-size: 12px;
    color: #666;
    margin-bottom: 4px;
    display: flex;
    flex-flow: row nowrap;
    &:last-child{
        margin-bottom: 0;
    }
    .description-item-title{
        white-space: nowrap;
        margin-right: 10px;
        font-size: 12px;
        color: $text-menu-second;
    }
    .description-item-content{
        font-size: 12px;
        color: $text-menu-second;
        display: flex;
        flex-flow: row wrap;
    }
}

.export-datetime{
    user-select: none;
    width: 100%;
    cursor: pointer;

    .value{
        color: $text-menu-second;
        white-space: nowrap;
        &:hover{
            color: $color-main;
            text-decoration: underline;
        }
    }
}

.session-list{
    display: flex;
    flex-flow: column nowrap;
    gap: 10px;
    margin-top: 10px;
}
.session-card{
    padding: 10px 12px;
    border: 1px solid $color-border-menu;
    border-radius: 6px;
}
.session-card-head{
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 4px;
}
.session-name{
    flex: 1;
    min-width: 0;
    color: white;
    font-size: 14px;
    font-weight: 600;
    line-height: 1.35;
    white-space: normal;
    overflow-wrap: anywhere;
    word-break: break-word;
}
.session-badges{
    display: flex;
    flex-flow: row wrap;
    gap: 4px;
    flex-shrink: 0;
}
.session-badge{
    font-size: 11px;
    line-height: 1;
    padding: 3px 6px;
    border-radius: 999px;
    color: $color-main;
    background: rgba($color-main, 0.16);
    &.muted{
        color: $text-menu-second;
        background: rgba(255, 255, 255, 0.08);
    }
}
.session-meta{
    font-size: 12px;
    color: $text-menu-second;
    margin-top: 2px;
}
.session-card .btn-list{
    margin-top: 10px;
    .btn{
        width: auto;
        min-width: 96px;
        margin-right: 0;
        &.disabled{
            opacity: 0.55;
            pointer-events: none;
        }
    }
}
</style>
