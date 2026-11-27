<template>
    <PageHeader title="密码管理">
        <template #after-title>
            <!-- 搜索 + 分组同一行：搜索固定普通宽度，分组横向滚动 -->
            <div class="password-header-filters" v-if="!isLoading && passwordList.length > 0">
                <div class="password-header-search">
                    <input class="password-search"
                           v-model.trim="keyword"
                           type="text"
                           placeholder="搜索">
                    <span class="password-search-clear"
                          v-show="keyword.length > 0"
                          title="清空"
                          @mousedown.prevent="keyword = ''">✕</span>
                </div>
                <div class="password-group-list" v-if="groupList.length > 0">
                    <div :class="['password-group-item', {active: groupActive === null}]"
                         @click="groupActive = null">全部<span class="count">{{ passwordList.length }}</span></div>
                    <div :class="['password-group-item', {active: groupActive === group.name}]"
                         v-for="group in groupList" :key="group.name"
                         @click="groupActive = group.name">
                        {{ group.name || '未分组' }}<span class="count">{{ group.count }}</span>
                    </div>
                </div>
            </div>
        </template>
        <template v-if="!isSelectMode">
            <TabIcon v-if="hasRevealablePasswords"
                     @click="toggleRevealAll"
                     :icon="isAllRevealed ? '内容隐藏' : '内容显示'"
                     :title="isAllRevealed ? '隐藏全部密码' : '显示全部密码'"/>
            <TabIcon v-if="passwordList.length > 0"
                     @click="enterSelectMode"
                     icon="编辑"
                     title="多选"/>
            <TabIcon @click="pickImportFile" icon="文件" title="导入 Google 密码 CSV"/>
            <TabIcon @click="openAddForm" icon="添加" title="添加密码"/>
        </template>
        <!-- PC：操作进 header 右侧同一行；移动端样式里会整行换到下方 -->
        <div class="password-batch-bar" v-else>
            <span class="batch-count">已选 {{ selectedIds.size }}</span>
            <div class="batch-actions">
                <button type="button" class="batch-btn" @click="toggleSelectAll">
                    {{ isAllFilteredSelected ? '取消全选' : '全选' }}
                </button>
                <button type="button" class="batch-btn primary" :disabled="selectedIds.size === 0" @click="openBatchGroup">改分组</button>
                <button type="button" class="batch-btn danger" :disabled="selectedIds.size === 0 || isBatchActing" @click="batchDeleteSelected">删除</button>
                <button type="button" class="batch-btn" @click="exitSelectMode">取消</button>
            </div>
        </div>
    </PageHeader>
    <input ref="refImportInput"
           class="password-import-input"
           type="file"
           accept=".csv,text/csv"
           @change="onImportFileChange">
    <MenuPanelContainer>
        <div v-if="isLoading" class="pt-8 pb-8">
            <Loading :loading="isLoading"/>
        </div>
        <div v-else>
            <div class="password-list" v-if="passwordListFiltered.length > 0">
                <PasswordItem v-for="item in passwordListFiltered"
                              :key="item.id"
                              :item="item"
                              :revealed-password="revealedPasswords[item.id]"
                              :selectable="isSelectMode"
                              :selected="selectedIds.has(item.id)"
                              @edit="openEditForm"
                              @delete="deleteItem"
                              @reveal="onReveal"
                              @hide="onHide"
                              @toggle-select="onSelectItem"/>
            </div>

            <div v-else class="password-tip">
                <template v-if="passwordList.length === 0">
                    <p>还没有保存任何密码</p>
                    <p>点击右上角 “+” 添加，或用文件夹图标导入 Google 密码 CSV</p>
                    <p class="password-tip-desc">密码在服务端加密存储，列表中默认隐藏，需要时点击显示或复制</p>
                </template>
                <p v-else>没有符合条件的条目</p>
            </div>
        </div>
    </MenuPanelContainer>

    <!-- 新增 / 编辑表单：PC 为居中弹窗，移动端为整页 -->
    <Teleport to="body">
        <transition enter-active-class="animated-fast fadeIn" leave-active-class="animated-fast fadeOut">
            <div class="password-dialog-mask" v-if="isFormShowed" @mousedown.self="closeForm">
                <form class="password-dialog" @submit.prevent="submitForm" @keydown.esc="closeForm">
                    <div class="password-dialog-header">
                        <div class="title">{{ form.id ? '编辑密码' : '添加密码' }}</div>
                        <div class="close-btn" title="关闭" @click="closeForm">
                            <img :src="SVG_ICONS.tab_icons.close" alt="关闭">
                        </div>
                    </div>

                    <div class="password-dialog-body">
                        <div class="pv-field">
                            <label for="pv-name">名称<span class="required">*</span></label>
                            <input v-model="form.name" id="pv-name" ref="refNameInput" type="text" maxlength="100" placeholder="如：GitHub">
                        </div>
                        <div class="pv-field">
                            <label for="pv-group">分组</label>
                            <input v-model="form.group_name" id="pv-group" type="text" maxlength="50"
                                   list="pv-group-options" placeholder="如：工作、社交">
                            <datalist id="pv-group-options">
                                <option v-for="group in groupList.filter(item => item.name)" :key="group.name" :value="group.name"/>
                            </datalist>
                        </div>
                        <div class="pv-field">
                            <label for="pv-username">账号</label>
                            <input v-model="form.username" id="pv-username" type="text" maxlength="200" autocomplete="off">
                        </div>
                        <div class="pv-field">
                            <label for="pv-password">密码</label>
                            <div class="pv-input-with-actions">
                                <input v-model="form.password"
                                       id="pv-password"
                                       :class="{mono: isFormPasswordVisible}"
                                       :type="isFormPasswordVisible ? 'text' : 'password'"
                                       maxlength="500"
                                       autocomplete="new-password"
                                       :placeholder="form.id && !isFormPasswordLoaded ? '正在读取原密码...' : ''"
                                       :disabled="!!form.id && !isFormPasswordLoaded">
                                <div class="pv-input-actions">
                                    <div class="pv-input-action"
                                         :title="isFormPasswordVisible ? '隐藏密码' : '显示密码'"
                                         @click="isFormPasswordVisible = !isFormPasswordVisible">
                                        <img :src="isFormPasswordVisible ? SVG_ICONS.tab_icons.contentHide : SVG_ICONS.tab_icons.contentShow" alt="显示">
                                    </div>
                                    <div class="pv-input-action text" title="随机生成 16 位密码" @click="generatePassword">生成</div>
                                </div>
                            </div>
                        </div>
                        <div class="pv-field full">
                            <label for="pv-website">网址</label>
                            <input v-model="form.website" id="pv-website" type="text" maxlength="500" placeholder="https://">
                        </div>
                        <div class="pv-field full">
                            <label for="pv-note">备注</label>
                            <textarea v-model="form.note" id="pv-note" rows="4" maxlength="2000"></textarea>
                        </div>
                    </div>

                    <div class="password-dialog-footer">
                        <button class="pv-btn" type="button" @click="closeForm">取消</button>
                        <button class="pv-btn primary" type="submit" :disabled="isSubmitting">
                            {{ isSubmitting ? '保存中...' : '保存' }}
                        </button>
                    </div>
                </form>
            </div>
        </transition>
    </Teleport>

    <!-- 批量改分组 -->
    <Teleport to="body">
        <transition enter-active-class="animated-fast fadeIn" leave-active-class="animated-fast fadeOut">
            <div class="password-dialog-mask" v-if="isBatchGroupShowed" @mousedown.self="closeBatchGroup">
                <form class="password-dialog password-dialog-compact" @submit.prevent="submitBatchGroup" @keydown.esc="closeBatchGroup">
                    <div class="password-dialog-header">
                        <div class="title">改分组（{{ selectedIds.size }} 条）</div>
                        <div class="close-btn" title="关闭" @click="closeBatchGroup">
                            <img :src="SVG_ICONS.tab_icons.close" alt="关闭">
                        </div>
                    </div>
                    <div class="password-dialog-body">
                        <div class="pv-field full">
                            <label for="pv-batch-group">分组名称</label>
                            <input v-model.trim="batchGroupName"
                                   id="pv-batch-group"
                                   ref="refBatchGroupInput"
                                   type="text"
                                   maxlength="50"
                                   placeholder="留空则为未分组">
                        </div>
                        <div class="pv-field full">
                            <label>快捷选择</label>
                            <div class="password-group-list password-batch-group-picks">
                                <div :class="['password-group-item', {active: batchGroupName === ''}]"
                                     @click="batchGroupName = ''">未分组</div>
                                <div :class="['password-group-item', {active: batchGroupName === group.name}]"
                                     v-for="group in namedGroupList"
                                     :key="group.name"
                                     @click="batchGroupName = group.name">{{ group.name }}</div>
                            </div>
                        </div>
                    </div>
                    <div class="password-dialog-footer">
                        <button class="pv-btn" type="button" @click="closeBatchGroup">取消</button>
                        <button class="pv-btn primary" type="submit" :disabled="isBatchActing">
                            {{ isBatchActing ? '处理中...' : '确定' }}
                        </button>
                    </div>
                </form>
            </div>
        </transition>
    </Teleport>
</template>

<script lang="ts" setup>
import Loading from "@/components/Loading.vue"
import TabIcon from "@/components/TabIcon.vue"
import PageHeader from "@/framework/pageHeader/PageHeader.vue"
import MenuPanelContainer from "@/framework/MenuPanelContainer.vue";
import passwordVaultApi from "@/api/passwordVaultApi.ts"
import {popMessage} from "@/utility.ts";
import {computed, nextTick, onMounted, ref} from "vue";
import {
    parseGooglePasswordCsv,
    PasswordVaultDetailEntity,
    PasswordVaultEntity,
    PasswordVaultForm,
    PasswordVaultImportResult,
    PasswordVaultRevealItem,
} from "@/view/PasswordVault/PasswordVault.ts";
import PasswordItem from "@/view/PasswordVault/PasswordItem.vue";
import SVG_ICONS from "@/assets/icons/SVG_ICONS.ts";

const isLoading = ref(false)
const passwordList = ref<PasswordVaultEntity[]>([])
const keyword = ref('')
const groupActive = ref<string | null>(null)   // null 表示全部分组
// 已解密的密码缓存（id -> 明文），存在即表示当前为显示状态
const revealedPasswords = ref<Record<number, string>>({})
const isRevealAllLoading = ref(false)
const isImporting = ref(false)
const refImportInput = ref<HTMLInputElement>()

// 多选
const isSelectMode = ref(false)
const selectedIds = ref<Set<number>>(new Set())
// Shift 区间选择的锚点（最近一次非 Shift 点击）
const selectAnchorId = ref<number | null>(null)
const isBatchActing = ref(false)
const isBatchGroupShowed = ref(false)
const batchGroupName = ref('')
const refBatchGroupInput = ref<HTMLInputElement>()

onMounted(() => {
    isLoading.value = true
    getPasswordList()
})

// 获取密码列表
function getPasswordList(){
    passwordVaultApi
        .list()
        .then(res => {
            passwordList.value = res.data || []
            // 当前分组已不存在时回到全部
            if (groupActive.value !== null && !groupList.value.some(item => item.name === groupActive.value)) {
                groupActive.value = null
            }
            // 清理已删除条目的明文缓存与多选状态
            const idSet = new Set(passwordList.value.map(item => item.id))
            Object.keys(revealedPasswords.value).forEach(id => {
                if (!idSet.has(Number(id))) delete revealedPasswords.value[Number(id)]
            })
            if (selectedIds.value.size > 0) {
                const next = new Set<number>()
                selectedIds.value.forEach(id => {
                    if (idSet.has(id)) next.add(id)
                })
                selectedIds.value = next
            }
            if (selectAnchorId.value !== null && !idSet.has(selectAnchorId.value)) {
                selectAnchorId.value = null
            }
        })
        .finally(() => {
            isLoading.value = false
        })
}

// 分组列表及条目数量；只有一个“未分组”时不显示分组栏
const groupList = computed(() => {
    const countMap = new Map<string, number>()
    passwordList.value.forEach(item => {
        countMap.set(item.group_name, (countMap.get(item.group_name) || 0) + 1)
    })
    if (countMap.size === 1 && countMap.has('')) return []
    return Array.from(countMap.entries())
        .map(([name, count]) => ({name, count}))
        .sort((a, b) => {
            // 未分组排在最后
            if (!a.name) return 1
            if (!b.name) return -1
            return a.name.localeCompare(b.name, 'zh')
        })
})

// 有名称的分组，供批量改分组快捷选择
const namedGroupList = computed(() => groupList.value.filter(item => item.name))

// 按分组、关键字筛选后的列表
const passwordListFiltered = computed(() => {
    const kw = keyword.value.toLowerCase()
    return passwordList.value.filter(item => {
        if (groupActive.value !== null && item.group_name !== groupActive.value) return false
        if (!kw) return true
        return [item.name, item.website, item.username, item.note]
            .some(value => (value || '').toLowerCase().includes(kw))
    })
})

// 当前筛选结果是否已全部选中
const isAllFilteredSelected = computed(() => {
    const list = passwordListFiltered.value
    return list.length > 0 && list.every(item => selectedIds.value.has(item.id))
})

function enterSelectMode(){
    isSelectMode.value = true
    selectedIds.value = new Set()
    selectAnchorId.value = null
}

function exitSelectMode(){
    isSelectMode.value = false
    selectedIds.value = new Set()
    selectAnchorId.value = null
    closeBatchGroup()
}

// Ctrl/Cmd：叠加点选；Shift：按当前筛选列表做区间选择；普通点击：切换单条
function onSelectItem(payload: {id: number, ctrlKey: boolean, metaKey: boolean, shiftKey: boolean}){
    const {id, ctrlKey, metaKey, shiftKey} = payload
    // 未进多选时，Ctrl/Cmd/Shift 点击直接进入多选
    if (!isSelectMode.value) {
        isSelectMode.value = true
        selectedIds.value = new Set()
        selectAnchorId.value = null
    }

    const list = passwordListFiltered.value
    const index = list.findIndex(item => item.id === id)
    if (index < 0) return

    // Shift 区间：从锚点到当前项（基于筛选后的顺序）
    if (shiftKey && selectAnchorId.value !== null) {
        const anchorIndex = list.findIndex(item => item.id === selectAnchorId.value)
        if (anchorIndex >= 0) {
            const from = Math.min(anchorIndex, index)
            const to = Math.max(anchorIndex, index)
            // Ctrl/Cmd + Shift：在已有选中上追加区间；仅 Shift：选中替换为该区间
            const next = (ctrlKey || metaKey) ? new Set(selectedIds.value) : new Set<number>()
            for (let i = from; i <= to; i++) next.add(list[i].id)
            selectedIds.value = next
            return
        }
    }

    const next = new Set(selectedIds.value)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    selectedIds.value = next
    selectAnchorId.value = id
}

// 全选 / 取消全选：仅针对当前筛选结果
function toggleSelectAll(){
    if (isAllFilteredSelected.value) {
        const next = new Set(selectedIds.value)
        passwordListFiltered.value.forEach(item => next.delete(item.id))
        selectedIds.value = next
        return
    }
    const next = new Set(selectedIds.value)
    passwordListFiltered.value.forEach(item => next.add(item.id))
    selectedIds.value = next
}

function openBatchGroup(){
    if (selectedIds.value.size === 0) return
    batchGroupName.value = ''
    isBatchGroupShowed.value = true
    nextTick(() => refBatchGroupInput.value?.focus())
}

function closeBatchGroup(){
    isBatchGroupShowed.value = false
    batchGroupName.value = ''
}

async function submitBatchGroup(){
    if (selectedIds.value.size === 0 || isBatchActing.value) return
    const ids = Array.from(selectedIds.value)
    const groupName = batchGroupName.value.trim()
    isBatchActing.value = true
    try {
        const res = await passwordVaultApi.batchGroup({ids, group_name: groupName})
        popMessage('success', res.message || `已更新 ${ids.length} 条`, () => {}, 1.5)
        closeBatchGroup()
        selectedIds.value = new Set()
        getPasswordList()
    } catch {
        popMessage('danger', '改分组失败', () => {}, 2)
    } finally {
        isBatchActing.value = false
    }
}

async function batchDeleteSelected(){
    const count = selectedIds.value.size
    if (count === 0 || isBatchActing.value) return
    if (!window.confirm(`确定删除选中的 ${count} 条密码？删除后无法恢复`)) return
    const ids = Array.from(selectedIds.value)
    isBatchActing.value = true
    try {
        const res = await passwordVaultApi.batchDelete({ids})
        ids.forEach(id => delete revealedPasswords.value[id])
        popMessage('success', res.message || `已删除 ${count} 条`, () => {}, 1.5)
        selectedIds.value = new Set()
        getPasswordList()
    } catch {
        popMessage('danger', '批量删除失败', () => {}, 2)
    } finally {
        isBatchActing.value = false
    }
}

// 获取单条明文密码
function fetchPassword(id: number): Promise<string> {
    return passwordVaultApi
        .detail({id})
        .then(res => (res.data as PasswordVaultDetailEntity).password || '')
}

// 列表中是否存在可显隐的密码条目
const hasRevealablePasswords = computed(() =>
    passwordList.value.some(item => item.has_password)
)

// 有密码的条目是否全部处于显示状态
const isAllRevealed = computed(() => {
    const withPassword = passwordList.value.filter(item => item.has_password)
    return withPassword.length > 0
        && withPassword.every(item => revealedPasswords.value[item.id] !== undefined)
})

function onReveal(id: number, password: string){
    revealedPasswords.value[id] = password
}

function onHide(id: number){
    delete revealedPasswords.value[id]
}

// 一键显示 / 隐藏全部密码（显示时走批量接口，避免 N 次 detail）
async function toggleRevealAll(){
    if (isRevealAllLoading.value) return
    if (isAllRevealed.value) {
        revealedPasswords.value = {}
        return
    }
    isRevealAllLoading.value = true
    try {
        const res = await passwordVaultApi.revealAll()
        const list = (res.data || []) as PasswordVaultRevealItem[]
        const next: Record<number, string> = {}
        list.forEach(item => {
            next[item.id] = item.password || ''
        })
        revealedPasswords.value = next
    } finally {
        isRevealAllLoading.value = false
    }
}

// 触发隐藏的文件选择，导入 Google / Chrome 导出的 CSV
function pickImportFile(){
    if (isImporting.value) return
    if (refImportInput.value) refImportInput.value.value = ''
    refImportInput.value?.click()
}

async function onImportFileChange(event: Event){
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    isImporting.value = true
    try {
        const text = await file.text()
        const items = parseGooglePasswordCsv(text)
        if (items.length === 0) {
            popMessage('warning', '未识别到有效密码条目，请确认是 Google / Chrome 导出的 CSV', () => {}, 3)
            return
        }
        if (!window.confirm(`将导入 ${items.length} 条密码到分组「Google」，是否继续？\n导入后请尽快删除本地 CSV 文件。`)) return
        const res = await passwordVaultApi.importBatch({items, group_name: 'Google'})
        const result = (res.data || {}) as PasswordVaultImportResult
        const imported = result.imported ?? items.length
        const skipped = result.skipped ?? 0
        popMessage('success', skipped > 0 ? `已导入 ${imported} 条，跳过 ${skipped} 条` : `已导入 ${imported} 条`, () => {}, 2)
        groupActive.value = 'Google'
        getPasswordList()
    } catch {
        popMessage('danger', '导入失败，请稍后重试', () => {}, 2)
    } finally {
        isImporting.value = false
        if (refImportInput.value) refImportInput.value.value = ''
    }
}

function deleteItem(item: PasswordVaultEntity){
    if (!window.confirm(`确定删除「${item.name}」？删除后无法恢复`)) return
    passwordVaultApi
        .delete({id: item.id})
        .then(res => {
            popMessage('success', res.message, () => {}, 1)
            delete revealedPasswords.value[item.id]
            getPasswordList()
        })
}


// ---------- 表单 ----------
const isFormShowed = ref(false)
const isSubmitting = ref(false)
const isFormPasswordVisible = ref(false)
const isFormPasswordLoaded = ref(false)   // 编辑时原密码是否已读取
let formPasswordOrigin = ''               // 编辑时的原密码，用于判断是否修改

function emptyForm(): PasswordVaultForm {
    return {name: '', website: '', username: '', password: '', group_name: groupActive.value || '', note: ''}
}
const form = ref<PasswordVaultForm>(emptyForm())
const refNameInput = ref<HTMLInputElement>()

// 打开表单并聚焦名称输入框，便于直接输入和 Esc 关闭
function showForm(){
    isFormShowed.value = true
    nextTick(() => refNameInput.value?.focus())
}

function openAddForm(){
    form.value = emptyForm()
    formPasswordOrigin = ''
    isFormPasswordLoaded.value = true
    isFormPasswordVisible.value = false
    showForm()
}

function openEditForm(item: PasswordVaultEntity){
    form.value = {
        id: item.id,
        name: item.name,
        website: item.website,
        username: item.username,
        password: '',
        group_name: item.group_name,
        note: item.note,
    }
    formPasswordOrigin = ''
    isFormPasswordVisible.value = false
    isFormPasswordLoaded.value = !item.has_password
    showForm()
    if (item.has_password) {
        fetchPassword(item.id)
            .then(password => {
                formPasswordOrigin = password
                form.value.password = password
                isFormPasswordLoaded.value = true
            })
            .catch(() => {
                closeForm()
            })
    }
}

function closeForm(){
    isFormShowed.value = false
    form.value = emptyForm()
    formPasswordOrigin = ''
}

// 生成 16 位随机密码
function generatePassword(){
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+'
    const values = new Uint32Array(16)
    crypto.getRandomValues(values)
    form.value.password = Array.from(values, value => chars[value % chars.length]).join('')
    isFormPasswordVisible.value = true
}

function submitForm(){
    if (!form.value.name.trim()) {
        popMessage('warning', '名称不能为空', () => {}, 1.5)
        return
    }
    if (form.value.id && !isFormPasswordLoaded.value) return
    const requestData: PasswordVaultForm = {...form.value}
    // 编辑时密码未改动则不提交，后端保留原密文
    if (requestData.id && requestData.password === formPasswordOrigin) {
        delete requestData.password
    }
    isSubmitting.value = true
    const request = requestData.id ? passwordVaultApi.modify(requestData) : passwordVaultApi.add(requestData)
    request
        .then(res => {
            popMessage('success', res.message, () => {}, 1)
            // 编辑后清空该条明文，避免展示过期密码
            if (requestData.id) delete revealedPasswords.value[requestData.id]
            closeForm()
            getPasswordList()
        })
        .finally(() => {
            isSubmitting.value = false
        })
}
</script>

<style scoped lang="scss">
@use "../../scss/plugin" as *;
@use "password-vault" as *;

// 多选时移动端放宽 header 高度，让操作条能换到第二行
@media (max-width: $grid-separate-width-sm) {
  :deep(.page-header){
    height: auto;
    min-height: $height-navbar;
    flex-wrap: wrap;
    align-items: center;
    row-gap: 0;
  }
}
</style>
