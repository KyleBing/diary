<template>
    <PageHeader title="密码管理" subtitle="点击账号或密码即可复制">
        <TabIcon @click="openAddForm" icon="添加" title="添加密码"/>
    </PageHeader>
    <MenuPanelContainer>
        <div v-if="isLoading" class="pt-8 pb-8">
            <Loading :loading="isLoading"/>
        </div>
        <div v-else>
            <!-- 搜索与分组筛选 -->
            <div class="password-toolbar" v-if="passwordList.length > 0">
                <input class="password-search"
                       v-model.trim="keyword"
                       type="text"
                       placeholder="搜索名称 / 网址 / 账号 / 备注">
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

            <div class="password-list" v-if="passwordListFiltered.length > 0">
                <div class="password-item" v-for="item in passwordListFiltered" :key="item.id">
                    <div class="password-item-header">
                        <div class="avatar" :style="avatarStyle(item.name)">{{ getAvatarText(item.name) }}</div>
                        <div class="title-wrapper">
                            <div class="name">
                                {{ item.name }}
                                <span class="group-tag" v-if="item.group_name">{{ item.group_name }}</span>
                            </div>
                            <a class="website" v-if="item.website"
                               :href="getSafeUrl(item.website)" target="_blank" rel="noopener noreferrer">{{ item.website }}</a>
                        </div>
                        <div class="icon-actions">
                            <div class="icon-action" title="编辑" @click="openEditForm(item)">
                                <img :src="ICONS.edit" alt="编辑">
                            </div>
                            <div class="icon-action danger" title="删除" @click="deleteItem(item)">
                                <img :src="ICONS.delete" alt="删除">
                            </div>
                        </div>
                    </div>

                    <div class="password-item-body" v-if="item.username || item.has_password">
                        <div class="field" v-if="item.username">
                            <div class="label">账号</div>
                            <div class="value copyable" title="点击复制账号" @click="copyText(item.username, '账号')">{{ item.username }}</div>
                            <div class="icon-actions">
                                <div class="icon-action" title="复制账号" @click="copyText(item.username, '账号')">
                                    <img :src="ICONS.copy" alt="复制">
                                </div>
                            </div>
                        </div>
                        <div class="field" v-if="item.has_password">
                            <div class="label">密码</div>
                            <div :class="['value', 'copyable', 'mono', {masked: revealedPasswords[item.id] === undefined}]"
                                 title="点击复制密码" @click="copyPassword(item)">
                                {{ revealedPasswords[item.id] ?? '••••••••' }}
                            </div>
                            <div class="icon-actions">
                                <div class="icon-action"
                                     :title="revealedPasswords[item.id] !== undefined ? '隐藏密码' : '显示密码'"
                                     @click="toggleReveal(item)">
                                    <img :src="revealedPasswords[item.id] !== undefined ? ICONS.contentHide : ICONS.contentShow" alt="显示">
                                </div>
                                <div class="icon-action" title="复制密码" @click="copyPassword(item)">
                                    <img :src="ICONS.copy" alt="复制">
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="note" v-if="item.note">{{ item.note }}</div>
                </div>
            </div>

            <div v-else class="password-tip">
                <template v-if="passwordList.length === 0">
                    <p>还没有保存任何密码</p>
                    <p>点击右上角 “+” 添加第一条</p>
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
</template>

<script lang="ts" setup>
import Loading from "@/components/Loading.vue"
import TabIcon from "@/components/TabIcon.vue"
import PageHeader from "@/framework/pageHeader/PageHeader.vue"
import MenuPanelContainer from "@/framework/MenuPanelContainer.vue";
import passwordVaultApi from "@/api/passwordVaultApi.ts"
import {popMessage} from "@/utility.ts";
import {computed, nextTick, onMounted, ref} from "vue";
import {PasswordVaultDetailEntity, PasswordVaultEntity, PasswordVaultForm} from "@/view/PasswordVault/PasswordVault.ts";
import SVG_ICONS from "@/assets/icons/SVG_ICONS.ts";

// 卡片内操作按钮统一用黑色图标，悬停反色由样式处理
const ICONS = SVG_ICONS.tab_icons_black

// 头像底色，按名称固定取色
const AVATAR_COLORS = ['#007AFF', '#4CD964', '#FF9500', '#5856D6', '#FF2D70', '#5AC8FA', '#FF3B30', '#8BC34A', '#CC73E1', '#A2845E']
function avatarStyle(name: string): string {
    let hash = 0
    for (const char of name) {
        hash = (hash * 31 + char.charCodeAt(0)) >>> 0
    }
    return `background-color: ${AVATAR_COLORS[hash % AVATAR_COLORS.length]}`
}
// 头像文字：取名称首个字符，英文转大写
function getAvatarText(name: string): string {
    return (Array.from(name.trim())[0] || '?').toUpperCase()
}

const isLoading = ref(false)
const passwordList = ref<PasswordVaultEntity[]>([])
const keyword = ref('')
const groupActive = ref<string | null>(null)   // null 表示全部分组
// 已解密的密码缓存（id -> 明文），存在即表示当前为显示状态
const revealedPasswords = ref<Record<number, string>>({})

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

// 只允许 http(s) 链接，没有协议时补全 https://
function getSafeUrl(url: string): string {
    const value = url.trim()
    if (/^https?:\/\//i.test(value)) return value
    if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return '#'
    return `https://${value}`
}

// 复制文本到剪贴板，不支持 Clipboard API 时回退 execCommand
async function copyText(text: string, label: string){
    try {
        await navigator.clipboard.writeText(text)
    } catch {
        const textarea = document.createElement('textarea')
        textarea.value = text
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        const isSuccess = document.execCommand('copy')
        document.body.removeChild(textarea)
        if (!isSuccess) {
            popMessage('warning', `${label}复制失败，请手动复制`, () => {}, 2)
            return
        }
    }
    popMessage('success', `${label}已复制到剪贴板`, () => {}, 1)
}

// 获取单条明文密码
function fetchPassword(id: number): Promise<string> {
    return passwordVaultApi
        .detail({id})
        .then(res => (res.data as PasswordVaultDetailEntity).password || '')
}

async function copyPassword(item: PasswordVaultEntity){
    const cached = revealedPasswords.value[item.id]
    const password = cached !== undefined ? cached : await fetchPassword(item.id)
    await copyText(password, '密码')
}

// 切换显示 / 隐藏明文密码
async function toggleReveal(item: PasswordVaultEntity){
    if (revealedPasswords.value[item.id] !== undefined) {
        delete revealedPasswords.value[item.id]
        return
    }
    revealedPasswords.value[item.id] = await fetchPassword(item.id)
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
            if (requestData.id) {
                delete revealedPasswords.value[requestData.id]
            }
            closeForm()
            getPasswordList()
        })
        .finally(() => {
            isSubmitting.value = false
        })
}
</script>

<style scoped lang="scss">
@use "password-vault" as *;
</style>
