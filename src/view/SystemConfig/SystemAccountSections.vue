<template>
    <!-- 编辑偏好 -->
    <div v-if="section === 'editor'" class="account-section">
        <div class="setup-card-title">
            <h3>编辑偏好</h3>
        </div>
        <div class="toggle-input-group">
            <label for="sys-redirect-after-save">保存后跳转详情</label>
            <div class="toggle-input-wrapper">
                <input
                    id="sys-redirect-after-save"
                    type="checkbox"
                    :checked="isRedirectToDetailAfterSave"
                    :disabled="isSavingRedirectPref"
                    @change="toggleRedirectAfterSave"
                >
                <label class="switch dark" for="sys-redirect-after-save"></label>
            </div>
        </div>
        <div class="desc mt-1">关闭时保存后留在编辑页；开启则保存成功后进入详情。</div>
    </div>

    <!-- AI 助手 -->
    <div v-else-if="section === 'ai'" class="account-section">
        <div class="setup-card-title">
            <h3>AI 助手</h3>
            <div class="desc mt-1">
                配置自己的 OpenAI 兼容接口后，编辑页才会出现 AI 图标。标题和内容会发到你填写的服务处理。
            </div>
        </div>
        <div class="input-group">
            <label for="ai-config-paste">粘贴配置</label>
            <textarea
                id="ai-config-paste"
                v-model="aiPasteText"
                rows="4"
                placeholder="url=https://api.deepseek.com&#10;key=sk-xxx&#10;model=deepseek-v4-flash"
                @input="applyAiPaste"
            ></textarea>
        </div>
        <div class="input-group">
            <label for="ai-config-url">API URL</label>
            <input id="ai-config-url" v-model.trim="aiForm.url" type="text" placeholder="https://api.deepseek.com">
        </div>
        <div class="input-group">
            <label for="ai-config-key">API Key</label>
            <input
                id="ai-config-key"
                v-model.trim="aiForm.key"
                :type="isAiKeyVisible ? 'text' : 'password'"
                placeholder="sk-..."
                autocomplete="off"
            >
        </div>
        <div class="input-group">
            <label for="ai-config-model">Model</label>
            <input id="ai-config-model" v-model.trim="aiForm.model" type="text" placeholder="deepseek-v4-flash">
        </div>
        <div class="btn-list">
            <div
                class="btn btn-active"
                :class="{disabled: isSavingAiConfig}"
                @click="saveAiConfig"
            >{{ isSavingAiConfig ? '保存中...' : '保存 AI 配置' }}</div>
            <div
                class="btn btn-active"
                :class="{disabled: isSavingAiConfig || !hasSavedAiConfig}"
                @click="clearAiConfig"
            >清除配置</div>
            <div class="btn btn-active" @click="isAiKeyVisible = !isAiKeyVisible">
                {{ isAiKeyVisible ? '隐藏 Key' : '显示 Key' }}
            </div>
        </div>
        <div class="desc mt-1">url、key、model 都填写并保存后，编辑输入框才会显示 AI 功能。</div>
    </div>

    <!-- 密码 -->
    <div v-else-if="section === 'password'" class="account-section">
        <div class="setup-card-title">
            <h3>密码</h3>
        </div>
        <div class="btn-list">
            <div class="btn btn-active" @click="goToChangePassword">修改密码</div>
        </div>
        <div class="desc mt-1">忘记密码时，请联系系统管理员重置密码。</div>
    </div>

    <!-- 登录设备 -->
    <div v-else-if="section === 'sessions'" class="account-section">
        <div class="setup-card-title">
            <h3>登录设备</h3>
            <div class="desc mt-1">查看各端登录时间与最后使用时间，并可远程退出某一设备。</div>
        </div>
        <div
            v-if="unknownSessions.length"
            class="btn-list session-batch-actions"
        >
            <div
                class="btn btn-active"
                :class="{disabled: batchClearing}"
                @click="askClearUnknownSessions"
            >{{ batchClearing ? '清除中…' : `清除未知设备（${unknownSessions.length}）` }}</div>
        </div>
        <div v-if="sessionsLoading && !sessions.length" class="desc">正在加载…</div>
        <div v-else-if="!sessions.length" class="desc">{{ sessionsError || '暂无登录设备' }}</div>
        <div v-else class="session-list">
            <div class="session-card" v-for="item in sessions" :key="item.id">
                <div class="session-card-head">
                    <div class="session-name">{{ sessionTitle(item) }}</div>
                    <div class="session-badges">
                        <span class="session-badge" v-if="item.current">本机</span>
                        <span class="session-badge muted" v-if="item.long_lived">长期</span>
                        <span class="session-badge muted" v-if="isUnknownSession(item)">未知</span>
                    </div>
                </div>
                <div class="session-meta" v-if="sessionPlatform(item)">{{ sessionPlatform(item) }}</div>
                <div class="session-meta" v-if="item.created_at">登录 {{ item.created_at }}</div>
                <div class="session-meta" v-if="item.last_used_at">最近 {{ item.last_used_at }}</div>
                <div class="session-meta" v-if="!item.long_lived && item.expires_at">到期 {{ item.expires_at }}</div>
                <div class="btn-list">
                    <div
                        class="btn btn-active"
                        :class="{disabled: revokingId === item.id || batchClearing}"
                        @click="askRevokeSession($event, item)"
                    >{{ item.current ? '退出本机' : '退出此设备' }}</div>
                </div>
            </div>
        </div>
        <div class="desc" v-if="sessionsError && sessions.length">{{ sessionsError }}</div>

        <ConfirmNearToast
            v-model="confirmShow"
            :title="confirmTitle"
            :x="confirmPos.x"
            :y="confirmPos.y"
            @confirm="onConfirmAction"
        />
    </div>

    <!-- 导出日记 -->
    <div v-else-if="section === 'export'" class="account-section">
        <div class="setup-card-title">
            <h3>导出日记</h3>
            <div class="desc mt-1">基于现有筛选条件导出日记内容到指定格式的文件。</div>
        </div>
        <div class="filter-wrapper">
            <div class="description-item">
                <div class="description-item-title">日记类别：</div>
                <div class="description-item-content">
                    <ExportCategorySelector/>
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
            <div class="description-item" v-if="projectStore.isFilterShared">
                <div class="description-item-title">是否筛选共享日记：</div>
                <div class="description-item-content"><span>是</span></div>
            </div>
        </div>
        <div class="btn-list mt-2">
            <div class="btn btn-active" @click="exportDiary('csv')">csv</div>
            <div class="btn btn-active" @click="exportDiary('json')">json</div>
            <div class="btn btn-active" @click="exportDiary('text')">txt</div>
            <div class="btn btn-active" @click="exportDiary('sql')">sql</div>
        </div>
        <div class="desc mt-1" v-if="isDownloadingContent">导出中，请耐心等待，勿进行其它操作...</div>
    </div>

    <!-- 再见 -->
    <div v-else-if="section === 'goodbye'" class="account-section">
        <div class="setup-card-title">
            <h3>再见</h3>
            <div class="desc mt-1">清空日记内容，或注销账号。</div>
        </div>
        <div class="btn-list">
            <div class="btn btn-active" @click="clearDiary">清空日记 ？</div>
            <div class="btn btn-active" @click="destroyAccount">注销账号 ？</div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import {computed, onMounted, ref, watch} from "vue"
import {storeToRefs} from "pinia"
import {useRouter} from "vue-router"
import {DatePicker} from "v-calendar"
import Moment from "moment"

import ExportCategorySelector from "@/view/Menu/MenuOtherFunction/ExportCategorySelector.vue"
import ConfirmNearToast from "@/view/SiteData/ConfirmNearToast.vue"
import {useProjectStore} from "@/pinia/useProjectStore"
import {useUserConfigStore} from "@/pinia/useUserConfigStore"
import {EMPTY_AI_CONFIG, formatAiConfigText, parseAiConfigText} from "@/utility/aiConfig"
import {AiConfig} from "@/entity/UserConfig"
import {useStatisticStore} from "@/pinia/useStatisticStore"
import {
    dateFormatter,
    deleteAuthorization,
    formatDiaryDateRangeLabel,
    getAuthorization,
    getDiaryConfigFromLocalStorage,
    popMessage,
    setDiaryConfig,
} from "@/utility"
import {DiarySearchParams, EntityDiaryFromServer} from "@/view/DiaryList/Diary"
import diaryApi from "@/api/diaryApi.js"
import userApi from "@/api/userApi.ts"
import {WeatherMap} from "@/entity/Weather"

export type AccountSectionId = 'editor' | 'ai' | 'password' | 'sessions' | 'export' | 'goodbye'

defineProps<{
    section: AccountSectionId
}>()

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
const statisticStore = useStatisticStore()
const router = useRouter()
const {isRedirectToDetailAfterSave} = storeToRefs(userConfigStore)

const isSavingRedirectPref = ref(false)
const isSavingAiConfig = ref(false)
const isAiKeyVisible = ref(false)
const aiPasteText = ref('')
const aiForm = ref<AiConfig>({...EMPTY_AI_CONFIG})
const hasSavedAiConfig = computed(() => userConfigStore.isAiConfigured)
const isDownloadingContent = ref(false)
const sessions = ref<LoginSession[]>([])
const sessionsLoading = ref(false)
const sessionsError = ref('')
const revokingId = ref<number | null>(null)
const batchClearing = ref(false)
const confirmShow = ref(false)
const confirmTitle = ref('确定退出该设备？')
const confirmPos = ref({x: 0, y: 0})
type PendingConfirm =
    | {kind: 'revoke', item: LoginSession}
    | {kind: 'clearUnknown'}
    | null
const pendingConfirm = ref<PendingConfirm>(null)

const unknownSessions = computed(() =>
    sessions.value.filter(item => isUnknownSession(item) && !item.current)
)

type ExportRange = {start: Date, end: Date} | null
const exportTimeRange = ref<ExportRange>(null)
const exportPopoverOptions = ref({
    visibility: 'click' as const,
    placement: 'bottom' as const,
    autoHide: true,
    showDelay: 0,
    hideDelay: 0,
})

onMounted(() => {
    if (projectStore.dateFilterTimeStart && projectStore.dateFilterTimeEnd) {
        const start = Moment(projectStore.dateFilterTimeStart, 'YYYY-MM-DD HH:mm:ss', true)
        const end = Moment(projectStore.dateFilterTimeEnd, 'YYYY-MM-DD HH:mm:ss', true)
        if (start.isValid() && end.isValid()) {
            exportTimeRange.value = {start: start.toDate(), end: end.toDate()}
        }
    }
    userConfigStore.fetchConfig().then(() => {
        syncAiFormFromStore()
    }).catch(() => {})
    loadSessions()
})

function syncAiFormFromStore() {
    aiForm.value = {...userConfigStore.aiConfig}
    const hasAnyValue = Boolean(aiForm.value.url || aiForm.value.key || aiForm.value.model)
    aiPasteText.value = hasAnyValue ? formatAiConfigText(aiForm.value) : ''
}

function applyAiPaste() {
    const parsed = parseAiConfigText(aiPasteText.value)
    if (parsed.url) aiForm.value.url = parsed.url
    if (parsed.key) aiForm.value.key = parsed.key
    if (parsed.model) aiForm.value.model = parsed.model
}

async function saveAiConfig() {
    if (isSavingAiConfig.value) return
    const nextConfig: AiConfig = {
        url: aiForm.value.url.trim(),
        key: aiForm.value.key.trim(),
        model: aiForm.value.model.trim(),
    }
    if (!nextConfig.url || !nextConfig.key || !nextConfig.model) {
        popMessage('warning', '请填写 url、key 和 model')
        return
    }
    isSavingAiConfig.value = true
    try {
        await userConfigStore.saveConfigJson({aiConfig: nextConfig})
        syncAiFormFromStore()
        popMessage('success', 'AI 配置已保存')
    } catch (err) {
        popMessage('danger', err instanceof Error ? err.message : '保存 AI 配置失败')
    } finally {
        isSavingAiConfig.value = false
    }
}

async function clearAiConfig() {
    if (isSavingAiConfig.value) return
    isSavingAiConfig.value = true
    try {
        await userConfigStore.saveConfigJson({aiConfig: {...EMPTY_AI_CONFIG}})
        aiForm.value = {...EMPTY_AI_CONFIG}
        aiPasteText.value = ''
        popMessage('success', '已清除 AI 配置')
    } catch (err) {
        popMessage('danger', err instanceof Error ? err.message : '清除 AI 配置失败')
    } finally {
        isSavingAiConfig.value = false
    }
}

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

/** 无设备名且无 client 标识的会话 */
function isUnknownSession(item: LoginSession) {
    const name = String(item.device_name || '').trim()
    const client = String(item.client || '').trim()
    return !name && !client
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

function openConfirm(event: MouseEvent | undefined, title: string, pending: PendingConfirm) {
    confirmTitle.value = title
    confirmPos.value = {
        x: event?.clientX ?? Math.round(window.innerWidth / 2),
        y: event?.clientY ?? Math.round(window.innerHeight / 3),
    }
    pendingConfirm.value = pending
    confirmShow.value = true
}

function askRevokeSession(event: MouseEvent, item: LoginSession) {
    if (!item?.id || revokingId.value || batchClearing.value) return
    const label = sessionTitle(item)
    openConfirm(
        event,
        item.current ? `确定退出本机「${label}」？` : `确定退出「${label}」？`,
        {kind: 'revoke', item},
    )
}

function askClearUnknownSessions(event: MouseEvent) {
    if (batchClearing.value || !unknownSessions.value.length) return
    openConfirm(
        event,
        `确定清除 ${unknownSessions.value.length} 条未知设备登录信息？`,
        {kind: 'clearUnknown'},
    )
}

function onConfirmAction() {
    const pending = pendingConfirm.value
    pendingConfirm.value = null
    if (!pending) return
    if (pending.kind === 'revoke') {
        doRevokeSession(pending.item)
        return
    }
    doClearUnknownSessions()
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

async function doClearUnknownSessions() {
    if (!unknownSessions.value.length || batchClearing.value) return
    batchClearing.value = true
    try {
        const res = await userApi.revokeUnknownSessions()
        const count = Number(res?.data?.count) || 0
        popMessage('success', res?.message || `已清除 ${count} 条未知设备`, null, 2)
        loadSessions()
    } catch (err: any) {
        popMessage('danger', err?.message || '清除未知设备失败', null, 2)
    } finally {
        batchClearing.value = false
    }
}

async function toggleRedirectAfterSave(event: Event) {
    const checked = (event.target as HTMLInputElement).checked
    isSavingRedirectPref.value = true
    try {
        await userConfigStore.saveConfigJson({isRedirectToDetailAfterSave: checked})
        popMessage('success', '已保存')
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
    if (projectStore.filteredCategories.length === 0) {
        conditions.push('全部类别')
    } else {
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
    if (projectStore.keywords.length > 0) {
        conditions.push(projectStore.keywords.join('+'))
    }
    const rangeLabel = formatDiaryDateRangeLabel(projectStore.dateFilterTimeStart, projectStore.dateFilterTimeEnd)
    if (rangeLabel) {
        conditions.push(rangeLabel.replace(/[<>:"/\\|?*]/g, '_'))
    }
    if (projectStore.isFilterShared) {
        conditions.push('仅共享')
    }
    return conditions.length > 0 ? `-${conditions.join('-')}` : ''
}

function exportDiary(fileFormat: string) {
    isDownloadingContent.value = true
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
            const diaryList = res.data
            const filterConditions = getFilterConditionsForFileName()
            const fileName = `日记导出-${getAuthorization()?.nickname}${filterConditions}-${dateFormatter(new Date(), 'yyyy-MM-dd_hhmmss')}`
            if (diaryList.length > 0) {
                switch (fileFormat) {
                    case 'csv':
                        downloadFile(`${fileName}.csv`, getCVSData(diaryList))
                        break
                    case 'json':
                        downloadFile(`${fileName}.json`, JSON.stringify(diaryList))
                        break
                    case 'text':
                        downloadFile(`${fileName}.txt`, getTextData(diaryList))
                        break
                    case 'sql':
                        downloadFile(`${fileName}.sql`, getSqlData(diaryList))
                        break
                }
            } else {
                popMessage('warning', '日记为空')
            }
        })
}

function getSqlData(diaryList: EntityDiaryFromServer[]) {
    let finalData = ''
    diaryList.forEach(diary => {
        const date = dateFormatter(new Date(diary.date))
        const dateModify = dateFormatter(new Date(diary.date_modify))
        const dateCreate = dateFormatter(new Date(diary.date_create))
        const category = statisticStore.categoryNameMap.get(diary.category)
        const uid = getAuthorization()?.uid ?? 0
        finalData = finalData.concat(`
INSERT INTO
diaryList(id, date, date_create, date_modify, category, is_markdown, is_public, temperature, temperature_outside, title, content, uid)
VALUES (${diary.id}, '${date}','${dateCreate}','${dateModify}','${category}',${diary.is_markdown},${diary.is_public},${diary.temperature},${diary.temperature_outside}, '${diary.title}', '${diary.content}',${uid});\n`)
    })
    return finalData
}

function getCVSData(diaryList: EntityDiaryFromServer[]) {
    let finalData = 'ID,日期,编辑时间,创建时间,类别,天气,身处温度,外界气温,Markdown,标题,内容\n'
    diaryList.forEach(diary => {
        const date = dateFormatter(new Date(diary.date))
        const dateModify = dateFormatter(new Date(diary.date_modify))
        const dateCreate = dateFormatter(new Date(diary.date_create))
        const is_markdown = diary.is_markdown === 0 ? '否' : '是'
        const temperature = diary.temperature === -273 ? '' : `${diary.temperature}℃`
        const temperature_outside = diary.temperature_outside === -273 ? '' : `${diary.temperature_outside}℃`
        const weather = WeatherMap.get(diary.weather)
        const category = statisticStore.categoryNameMap.get(diary.category)
        const content = diary.content.replace(/\"/g, '\"')
        finalData = finalData.concat(`${diary.id},${date},${dateModify},${dateCreate},${category},${weather},${temperature},${temperature_outside},${is_markdown},${diary.title},"${content}"\n`)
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
        const date = dateFormatter(new Date(diary.date))
        const dateModify = dateFormatter(new Date(diary.date_modify))
        const dateCreate = dateFormatter(new Date(diary.date_create))
        const is_markdown = diary.is_markdown === 0 ? '否' : '是'
        const temperature = diary.temperature === -273 ? '' : `${diary.temperature}℃`
        const temperature_outside = diary.temperature_outside === -273 ? '' : `${diary.temperature_outside}℃`
        const weather = WeatherMap.get(diary.weather)
        const category = statisticStore.categoryNameMap.get(diary.category)
        finalData = finalData.concat(`=== ${diary.id} =====================\n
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

function downloadFile(fileName: string, data: any) {
    const aLink = document.createElement('a')
    const blob = new Blob([data])
    aLink.download = fileName
    aLink.href = URL.createObjectURL(blob)
    aLink.click()
}
</script>

<style scoped lang="scss">
@use "../../scss/plugin" as *;

.account-section {
  // 与 SystemConfig / Setup 卡片标题一致（子组件需自带，父级 scoped 渗不进来）
  .setup-card-title {
    font-size: 16px;
    margin-bottom: 12px;
    color: $text-menu-first;

    h3 {
      margin: 0;
      font-size: 16px;
      font-weight: bold;
      color: $text-menu-first;
    }

    .desc {
      font-size: 12px;
      color: $text-menu-second;
      line-height: 1.5;
    }
  }

  // 对齐原账户菜单：两列操作按钮；PC 不再撑满宽卡片
  .btn-list {
    display: flex;
    justify-content: flex-start;
    flex-flow: row wrap;

    .btn {
      margin-bottom: 10px;
      width: 48%;
      margin-right: 4%;
      box-sizing: border-box;

      &:nth-child(2n) {
        margin-right: 0;
      }
    }
  }

  > .desc {
    font-size: 12px;
    color: $text-menu-second;
    line-height: 1.5;
  }

  .input-group {
    margin-bottom: 14px;

    label {
      display: block;
      margin-bottom: 6px;
      font-size: 12px;
      color: $text-menu-second;
    }

    input,
    textarea {
      width: 100%;
      box-sizing: border-box;
      border: 1px solid $color-border-menu;
      border-radius: 7px;
      background: $bg-menu;
      color: white;
      padding: 8px 12px;
      font-size: 14px;
      line-height: 1.5;

      &:focus {
        outline: none;
        box-shadow: 0 0 0 2px $color-main;
      }
    }

    textarea {
      min-height: 96px;
      resize: vertical;
      font-family: inherit;
    }
  }

  .btn-list .btn.disabled {
    opacity: 0.55;
    pointer-events: none;
  }

  @media (min-width: $grid-separate-width-md) {
    .btn-list .btn {
      width: auto;
      min-width: 132px;
      max-width: 200px;
      margin-right: 10px;
      padding: 8px 18px;
      font-size: 15px;

      &:nth-child(2n) {
        margin-right: 10px;
      }
    }
  }
}

.filter-wrapper {
  border: 1px solid $color-border-menu;
  padding: 8px 10px;
  border-radius: 5px;
}

.description-item {
  font-size: 12px;
  color: #666;
  margin-bottom: 4px;
  display: flex;
  flex-flow: row nowrap;

  &:last-child {
    margin-bottom: 0;
  }

  .description-item-title {
    white-space: nowrap;
    margin-right: 10px;
    font-size: 12px;
    color: $text-menu-second;
  }

  .description-item-content {
    font-size: 12px;
    color: $text-menu-second;
    display: flex;
    flex-flow: row wrap;
  }
}

.export-datetime {
  user-select: none;
  width: 100%;
  cursor: pointer;

  .value {
    color: $text-menu-second;
    white-space: nowrap;

    &:hover {
      color: $color-main;
      text-decoration: underline;
    }
  }
}

.session-batch-actions {
  margin-bottom: 12px;
}

.session-list {
  display: flex;
  flex-flow: column nowrap;
  gap: 10px;
  margin-top: 10px;
}

.session-card {
  padding: 10px 12px;
  border: 1px solid $color-border-menu;
  border-radius: 6px;
}

.session-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 4px;
}

.session-name {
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

.session-badges {
  display: flex;
  flex-flow: row wrap;
  gap: 4px;
  flex-shrink: 0;
}

.session-badge {
  font-size: 11px;
  line-height: 1;
  padding: 3px 6px;
  border-radius: 999px;
  color: $color-main;
  background: rgba($color-main, 0.16);

  &.muted {
    color: $text-menu-second;
    background: rgba(255, 255, 255, 0.08);
  }
}

.session-meta {
  font-size: 12px;
  color: $text-menu-second;
  margin-top: 2px;
}

.session-card .btn-list {
  margin-top: 10px;

  .btn {
    width: auto;
    min-width: 96px;
    max-width: 160px;
    margin-right: 0;
    margin-bottom: 0;
    padding: 7px 14px;
    font-size: 14px;

    &.disabled {
      opacity: 0.55;
      pointer-events: none;
    }
  }

  @media (min-width: $grid-separate-width-md) {
    .btn {
      min-width: 110px;
      max-width: 180px;
      padding: 8px 16px;
      font-size: 15px;
    }
  }
}
</style>
