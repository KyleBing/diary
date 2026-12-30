<template>
    <div class="body-login-bg setup-page system-config-page">
        <div class="body-login setup-body system-config-shell">
            <div class="setup-heading">
                <img class="setup-heading-logo" :src="SVG_ICONS.logo_icons.logo_config" alt="System Config">
                <div class="setup-heading-text">
                    <div class="setup-title-row">
                        <div class="setup-title">系统设置</div>
                        <button type="button" class="setup-title-back" @click="router.go(-1)">返回</button>
                    </div>
                    <div class="setup-subtitle">个人偏好与账户能力；管理员还可改服务端配置。</div>
                </div>
            </div>

            <div v-if="isLoading" class="setup-card">
                <div class="setup-card-title">正在读取系统设置...</div>
            </div>

            <div v-else class="system-config-split">
                <aside class="system-config-nav">
                    <button
                        v-for="item in sections"
                        :key="item.id"
                        type="button"
                        :class="['system-config-nav-item', {active: activeSection === item.id}]"
                        @click="activeSection = item.id"
                    >
                        {{ item.title }}
                    </button>
                </aside>

                <div class="system-config-main">
                    <div v-if="activeSection === 'header'" class="setup-card">
                        <HeaderLayoutEditor/>
                    </div>

                    <div
                        v-else-if="isAccountSection(activeSection)"
                        class="setup-card"
                    >
                        <SystemAccountSections :section="activeSection"/>
                    </div>

                    <div v-else-if="activeSection === 'invitation'" class="setup-card">
                        <div class="setup-card-title">
                            <h3>邀请码</h3>
                            <div class="desc mt-1">
                                <p>通用邀请码留空时，仅允许使用系统生成的邀请码注册。</p>
                            </div>
                        </div>
                        <div class="input-group">
                            <label for="invitation-code">通用邀请码</label>
                            <input id="invitation-code" v-model.trim="form.invitation_code" type="text" placeholder="可留空">
                        </div>
                    </div>

                    <div v-else-if="activeSection === 'qiniu'" class="setup-card">
                        <div class="setup-card-title">
                            <h3>七牛云</h3>
                            <div class="desc mt-1">
                                <p>七牛云主要用于存储用户头像。图片访问域名、Bucket 和样式后缀会下发给前端；Access Key 和 Secret Key 仅用于后台访问七牛云。 <a href="https://www.qiniu.com/" target="_blank">七牛云官网</a></p>
                            </div>
                        </div>
                        <div class="input-group">
                            <label for="qiniu-base-url">图片访问域名</label>
                            <input id="qiniu-base-url" v-model.trim="form.qiniu_img_base_url" type="text">
                        </div>
                        <div class="input-group">
                            <label for="qiniu-bucket-name">Bucket 名称</label>
                            <input id="qiniu-bucket-name" v-model.trim="form.qiniu_bucket_name" type="text">
                        </div>
                        <div class="input-group">
                            <label for="qiniu-style-suffix">样式后缀</label>
                            <input id="qiniu-style-suffix" v-model.trim="form.qiniu_style_suffix" type="text">
                        </div>
                        <div class="input-group">
                            <label for="qiniu-access-key">七牛 Access Key</label>
                            <input id="qiniu-access-key" v-model.trim="form.qiniu_access_key" type="text" placeholder="可留空">
                        </div>
                        <div class="input-group">
                            <label for="qiniu-secret-key">七牛 Secret Key</label>
                            <input id="qiniu-secret-key" v-model.trim="form.qiniu_secret_key" type="text" placeholder="可留空">
                        </div>
                    </div>

                    <div v-else-if="activeSection === 'weather'" class="setup-card">
                        <div class="setup-card-title">
                            <h3>天气服务</h3>
                            <div class="desc mt-1">
                                <p>如果需要使用和风天气，请先在和风天气控制台创建 API Key，并配置以下信息，有一定的免费额度可用。
                                    <a href="https://dev.qweather.com/" target="_blank">和风天气 API 文档</a>
                                </p>
                            </div>
                        </div>
                        <div class="input-group">
                            <label for="weather-api-key">和风天气 API Key</label>
                            <input id="weather-api-key" v-model.trim="form.hefeng_weather_api_key" type="text">
                        </div>
                        <div class="input-group">
                            <label for="weather-api-host">和风天气 Host</label>
                            <input id="weather-api-host" v-model.trim="form.hefeng_weather_api_host" type="text">
                        </div>
                    </div>

                    <div v-else-if="activeSection === 'registerTip'" class="setup-card">
                        <div class="setup-card-title">
                            <h3>注册提示</h3>
                            <div class="desc mt-1">注册提示会显示在注册页，支持 HTML 格式</div>
                        </div>
                        <div class="input-group">
                            <label for="register-tip">HTML 内容</label>
                            <textarea id="register-tip" v-model="form.register_tip" rows="6"></textarea>
                        </div>
                    </div>

                    <div v-else-if="activeSection === 'demo'" class="setup-card">
                        <div class="setup-card-title">
                            <h3>演示账户</h3>
                        </div>
                        <div class="toggle-input-group">
                            <label for="is-show-demo-account">显示演示账号入口</label>
                            <div class="toggle-input-wrapper">
                                <input
                                    id="is-show-demo-account"
                                    v-model="form.is_show_demo_account"
                                    type="checkbox"
                                >
                                <label class="switch dark" for="is-show-demo-account"></label>
                            </div>
                            <div class="desc mt-1">如果没有该账户，勾选时会自动创建；如果已存在，会自动修改密码成下面的新密码</div>
                        </div>
                        <div class="input-group">
                            <label for="demo-account">演示账号</label>
                            <input id="demo-account" v-model.trim="form.demo_account" type="text">
                        </div>
                        <div class="input-group">
                            <label for="demo-account-password">演示账号密码</label>
                            <input id="demo-account-password" v-model="form.demo_account_password" type="text">
                        </div>
                    </div>

                    <div class="setup-card" v-if="isAdminSection(activeSection)">
                        <div class="setup-card-title">操作</div>
                        <div class="btn-list">
                            <button
                                :class="['btn', isFormValid && !isSaving ? 'btn-active' : 'btn-inactive']"
                                :disabled="!isFormValid || isSaving"
                                @click="saveConfig"
                            >
                                {{ isSaving ? '保存中...' : '保存系统配置' }}
                            </button>
                            <button class="btn btn-default footer-back-btn" @click="router.go(-1)">返回</button>
                        </div>
                        <div class="desc mt-2" v-if="message">{{ message }}</div>
                    </div>

                    <div class="setup-card footer-back-card" v-else>
                        <div class="btn-list">
                            <button class="btn btn-default" @click="router.go(-1)">返回</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script lang="ts" setup>
import {computed, onMounted, reactive, ref, watch} from "vue"
import {useRoute, useRouter} from "vue-router"

import systemConfigApi from "@/api/systemConfigApi"
import SVG_ICONS from "@/assets/icons/SVG_ICONS"
import {AdminSystemConfig, DEFAULT_ADMIN_SYSTEM_CONFIG} from "@/entity/SystemConfig"
import {useProjectStore} from "@/pinia/useProjectStore"
import {useSystemConfigStore} from "@/pinia/useSystemConfigStore"
import {useUserConfigStore} from "@/pinia/useUserConfigStore"
import {popMessage} from "@/utility"
import HeaderLayoutEditor from "./HeaderLayoutEditor.vue"
import SystemAccountSections from "./SystemAccountSections.vue"
import type {AccountSectionId} from "./SystemAccountSections.vue"

type AdminSectionId = 'invitation' | 'qiniu' | 'weather' | 'registerTip' | 'demo'
type SectionId = 'header' | AccountSectionId | AdminSectionId

const PERSONAL_SECTIONS: {id: SectionId, title: string, adminOnly?: boolean}[] = [
    {id: 'header', title: '顶栏功能'},
    {id: 'editor', title: '编辑偏好'},
    {id: 'ai', title: 'AI 助手'},
    {id: 'password', title: '密码'},
    {id: 'sessions', title: '登录设备'},
    {id: 'export', title: '导出日记'},
    {id: 'goodbye', title: '再见'},
]

const ADMIN_SECTIONS: {id: SectionId, title: string, adminOnly: boolean}[] = [
    {id: 'invitation', title: '邀请码', adminOnly: true},
    {id: 'qiniu', title: '七牛云', adminOnly: true},
    {id: 'weather', title: '天气服务', adminOnly: true},
    {id: 'registerTip', title: '注册提示', adminOnly: true},
    {id: 'demo', title: '演示账户', adminOnly: true},
]

const ACCOUNT_IDS: AccountSectionId[] = ['editor', 'ai', 'password', 'sessions', 'export', 'goodbye']
const ADMIN_IDS: AdminSectionId[] = ['invitation', 'qiniu', 'weather', 'registerTip', 'demo']

const router = useRouter()
const route = useRoute()
const projectStore = useProjectStore()
const systemConfigStore = useSystemConfigStore()
const userConfigStore = useUserConfigStore()

const isLoading = ref(true)
const isSaving = ref(false)
const message = ref('')
const activeSection = ref<SectionId>('header')

const form = reactive<AdminSystemConfig>({
    ...DEFAULT_ADMIN_SYSTEM_CONFIG,
})

const sections = computed(() => {
    const list = [...PERSONAL_SECTIONS]
    if (projectStore.isAdminUser) {
        list.push(...ADMIN_SECTIONS)
    }
    return list
})

const isFormValid = computed(() => {
    if (form.is_show_demo_account) {
        return form.demo_account.trim().length > 0 && form.demo_account_password.length > 0
    }
    return true
})

function isAccountSection(id: SectionId): id is AccountSectionId {
    return ACCOUNT_IDS.includes(id as AccountSectionId)
}

function isAdminSection(id: SectionId): id is AdminSectionId {
    return ADMIN_IDS.includes(id as AdminSectionId)
}

function applySectionFromQuery() {
    const raw = String(route.query.section || '')
    const allowed = sections.value.map(item => item.id)
    if (raw && allowed.includes(raw as SectionId)) {
        activeSection.value = raw as SectionId
    } else if (!allowed.includes(activeSection.value)) {
        activeSection.value = 'header'
    }
}

onMounted(async () => {
    document.title = '日记 - 系统设置'
    try {
        await userConfigStore.fetchConfig(true)
        if (projectStore.isAdminUser) {
            const res = await systemConfigApi.getAdmin()
            Object.assign(form, res.data)
            systemConfigStore.APPLY_CONFIG(res.data)
        }
    } catch (err: any) {
        popMessage('danger', err?.message || '读取系统设置失败', undefined, 4)
    } finally {
        isLoading.value = false
        applySectionFromQuery()
    }
})

watch(() => route.query.section, () => {
    applySectionFromQuery()
})

watch(sections, () => {
    applySectionFromQuery()
})

async function saveConfig() {
    if (!isFormValid.value || isSaving.value || !projectStore.isAdminUser) {
        return
    }

    isSaving.value = true
    message.value = ''
    try {
        const res = await systemConfigApi.save({...form})
        Object.assign(form, res.data)
        systemConfigStore.APPLY_CONFIG(res.data)
        message.value = res.message
        popMessage('success', res.message)
    } catch (err: any) {
        popMessage('danger', err?.message || '保存系统配置失败')
    } finally {
        isSaving.value = false
    }
}
</script>

<style scoped lang="scss">
@use "../Setup/setup-wizard" as *;
@use "system-config-page" as *;
</style>
