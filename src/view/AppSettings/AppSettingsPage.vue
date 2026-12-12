<template>
    <div class="body-login-bg setup-page app-settings-page">
        <div class="body-login setup-body app-settings-shell">
            <div class="logo-wrapper">
                <div class="logo">
                    <img :src="SVG_ICONS.tab_icons.listSimple" alt="App Settings">
                </div>
            </div>
            <div class="setup-title">应用设置</div>
            <div class="setup-subtitle">针对当前账号的个人偏好，会同步到各端。</div>

            <div v-if="isLoading" class="setup-card">
                <div class="setup-card-title">正在读取应用设置...</div>
            </div>

            <div v-else class="app-settings-split">
                <aside class="app-settings-nav">
                    <button
                        v-for="item in sections"
                        :key="item.id"
                        type="button"
                        :class="['app-settings-nav-item', {active: activeSection === item.id}]"
                        @click="activeSection = item.id"
                    >
                        {{ item.title }}
                    </button>
                </aside>

                <div class="app-settings-main">
                    <div v-if="activeSection === 'editor'" class="setup-card">
                        <div class="setup-card-title">
                            <h3>编辑偏好</h3>
                        </div>
                        <div class="toggle-input-group">
                            <label for="redirect-after-save">保存后跳转详情</label>
                            <div class="toggle-input-wrapper">
                                <input
                                    id="redirect-after-save"
                                    type="checkbox"
                                    :checked="isRedirectToDetailAfterSave"
                                    :disabled="userConfigStore.isSaving"
                                    @change="toggleRedirectAfterSave"
                                >
                                <label class="switch dark" for="redirect-after-save"></label>
                            </div>
                        </div>
                        <div class="desc mt-1">关闭时保存后留在编辑页；开启则保存成功后进入详情。</div>
                    </div>

                    <div v-else-if="activeSection === 'header'" class="setup-card">
                        <div class="setup-card-title">
                            <h3>客户端顶栏</h3>
                            <div class="desc mt-1">
                                iPhone / iPad 顶栏功能布局在 App 内拖放配置，并写入个人资料（user-config），换设备登录会同步。
                            </div>
                        </div>
                        <div class="header-sync-card">
                            <div class="header-sync-row">
                                <span class="label">当前 Logo</span>
                                <span class="value">{{ phoneLogoLabel }}</span>
                            </div>
                            <div class="header-sync-row">
                                <span class="label">中间 Logo · 左</span>
                                <span class="value">{{ formatFeatures(phoneCenterLayout?.left) }}</span>
                            </div>
                            <div class="header-sync-row">
                                <span class="label">中间 Logo · 右</span>
                                <span class="value">{{ formatFeatures(phoneCenterLayout?.right) }}</span>
                            </div>
                            <div class="header-sync-row">
                                <span class="label">左侧 Logo · 左</span>
                                <span class="value">{{ formatFeatures(phoneLeadingLayout?.left) }}</span>
                            </div>
                            <div class="header-sync-row">
                                <span class="label">左侧 Logo · 右</span>
                                <span class="value">{{ formatFeatures(phoneLeadingLayout?.right) }}</span>
                            </div>
                            <div class="header-sync-row">
                                <span class="label">iPad 功能区</span>
                                <span class="value">{{ formatFeatures(headerLayouts?.pad?.left) }}</span>
                            </div>
                        </div>
                        <div class="desc mt-2">网页端顶栏仍按现有布局；此处仅展示已同步的客户端配置。</div>
                    </div>

                    <div class="setup-card">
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
import {computed, onMounted, ref} from "vue"
import {storeToRefs} from "pinia"
import {useRouter} from "vue-router"

import SVG_ICONS from "@/assets/icons/SVG_ICONS"
import {useUserConfigStore} from "@/pinia/useUserConfigStore"
import {popMessage} from "@/utility"

type SectionId = 'editor' | 'header'

const FEATURE_LABELS: Record<string, string> = {
    dateFilter: '日期',
    hideContent: '隐藏',
    listStyle: '列表',
    add: '添加',
    category: '类别',
    categoryIcon: '类别图标',
    categoryDots: '类别点阵',
    todo: '待办',
    year: '年份',
    statistics: '统计',
    bill: '账单',
    bank: '银行卡',
    password: '密码',
    account: '账户',
    system: '系统设置',
    about: '关于',
}

const sections: {id: SectionId, title: string}[] = [
    {id: 'editor', title: '编辑偏好'},
    {id: 'header', title: '客户端顶栏'},
]

const router = useRouter()
const userConfigStore = useUserConfigStore()
const {isRedirectToDetailAfterSave} = storeToRefs(userConfigStore)

const isLoading = ref(true)
const activeSection = ref<SectionId>('editor')

const headerLayouts = computed(() => userConfigStore.headerLayouts)

const phoneLogoLabel = computed(() => {
    const mode = headerLayouts.value?.phoneLogoMode
    if (mode === 'leadingMenu') return '左侧 Logo'
    if (mode === 'centerToggle') return '中间 Logo'
    return '未配置（使用 App 默认）'
})

const phoneCenterLayout = computed(() =>
    headerLayouts.value?.phoneCenter || headerLayouts.value?.phone
)

const phoneLeadingLayout = computed(() =>
    headerLayouts.value?.phoneLeading || headerLayouts.value?.phone
)

onMounted(async () => {
    document.title = '日记 - 应用设置'
    try {
        await userConfigStore.fetchConfig(true)
    } catch (err: any) {
        popMessage('danger', err?.message || '读取应用设置失败', undefined, 4)
    } finally {
        isLoading.value = false
    }
})

function formatFeatures(list?: string[]) {
    if (!list || list.length === 0) return '—'
    return list.map(item => FEATURE_LABELS[item] || item).join(' · ')
}

async function toggleRedirectAfterSave(event: Event) {
    const checked = (event.target as HTMLInputElement).checked
    try {
        await userConfigStore.saveConfigJson({isRedirectToDetailAfterSave: checked})
        popMessage('success', '已保存')
    } catch (err: any) {
        popMessage('danger', err?.message || '保存失败')
    }
}
</script>

<style scoped lang="scss">
@use "../Setup/setup-wizard" as *;
@use "app-settings-page" as *;
</style>
