<template>
    <div :class="['password-item', {selectable, selected}]"
         @click="onItemClick($event)">
        <div class="password-item-header">
            <!-- 多选勾选框 -->
            <div class="select-check" v-if="selectable" :class="{on: selected}" aria-hidden="true">
                <span v-if="selected">✓</span>
            </div>
            <div class="avatar" :style="avatarStyle(item.name)">{{ getAvatarText(item.name) }}</div>
            <div class="title-wrapper">
                <div class="name">
                    {{ item.name }}
                    <span class="group-tag" v-if="item.group_name">{{ item.group_name }}</span>
                </div>
                <a class="website" v-if="item.website"
                   :href="getSafeUrl(item.website)"
                   target="_blank"
                   rel="noopener noreferrer"
                   @click.stop>{{ item.website }}</a>
            </div>
            <div class="icon-actions" v-if="!selectable">
                <div class="icon-action" title="编辑" @click.stop="emit('edit', item)">
                    <img :src="ICONS.edit" alt="编辑">
                </div>
                <div class="icon-action danger" title="删除" @click.stop="emit('delete', item)">
                    <img :src="ICONS.delete" alt="删除">
                </div>
            </div>
        </div>

        <div class="password-item-body" v-if="item.username || item.has_password" @click.stop>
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
                <div :class="['value', 'copyable', 'mono', {masked: !isRevealed}]"
                     title="点击复制密码" @click="copyPassword">
                    {{ revealedPassword ?? '••••••••' }}
                </div>
                <div class="icon-actions">
                    <div class="icon-action"
                         :title="isRevealed ? '隐藏密码' : '显示密码'"
                         @click="toggleReveal">
                        <img :src="isRevealed ? ICONS.contentHide : ICONS.contentShow" alt="显示">
                    </div>
                    <div class="icon-action" title="复制密码" @click="copyPassword">
                        <img :src="ICONS.copy" alt="复制">
                    </div>
                </div>
            </div>
        </div>

        <div class="note" v-if="item.note" @click.stop>{{ item.note }}</div>
    </div>
</template>

<script lang="ts" setup>
import passwordVaultApi from "@/api/passwordVaultApi.ts"
import {popMessage} from "@/utility.ts";
import {computed} from "vue";
import {PasswordVaultDetailEntity, PasswordVaultEntity} from "@/view/PasswordVault/PasswordVault.ts";
import SVG_ICONS from "@/assets/icons/SVG_ICONS.ts";

const props = defineProps<{
    item: PasswordVaultEntity
    // 父级传入的明文；undefined 表示掩码
    revealedPassword?: string
    // 是否处于多选模式
    selectable?: boolean
    selected?: boolean
}>()

const emit = defineEmits<{
    edit: [item: PasswordVaultEntity]
    delete: [item: PasswordVaultEntity]
    // 通知父级写入 / 清除明文缓存
    reveal: [id: number, password: string]
    hide: [id: number]
    // 多选点击；附带 ctrl/meta/shift，供区间与叠加选择
    'toggle-select': [payload: {id: number, ctrlKey: boolean, metaKey: boolean, shiftKey: boolean}]
}>()

// 卡片内操作按钮统一用黑色图标，悬停反色由样式处理
const ICONS = SVG_ICONS.tab_icons_black

const isRevealed = computed(() => props.revealedPassword !== undefined)

// 多选模式，或按住 Ctrl/Cmd/Shift 时把点击交给父级做点选 / 区间选
function onItemClick(event: MouseEvent){
    const withModifier = event.ctrlKey || event.metaKey || event.shiftKey
    if (!props.selectable && !withModifier) return
    emit('toggle-select', {
        id: props.item.id,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        shiftKey: event.shiftKey,
    })
}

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
function fetchPassword(): Promise<string> {
    return passwordVaultApi
        .detail({id: props.item.id})
        .then(res => (res.data as PasswordVaultDetailEntity).password || '')
}

async function copyPassword(){
    const password = props.revealedPassword !== undefined ? props.revealedPassword : await fetchPassword()
    await copyText(password, '密码')
}

// 切换显示 / 隐藏明文密码（状态由父级统一管理）
async function toggleReveal(){
    if (isRevealed.value) {
        emit('hide', props.item.id)
        return
    }
    emit('reveal', props.item.id, await fetchPassword())
}
</script>

<style scoped lang="scss">
@use "password-vault" as *;
</style>
