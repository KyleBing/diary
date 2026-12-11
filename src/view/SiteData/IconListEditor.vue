<template>
    <div class="sd-board is-icons">
        <aside class="sd-pane sd-list">
            <div class="sd-list-head">
                <span>分组 {{ modelValue.length }}</span>
                <div class="sd-list-actions">
                    <button type="button" class="sd-btn" title="回到顶部" @click="scrollListTop">到顶</button>
                    <button type="button" class="sd-btn primary" @click="addGroup">添加</button>
                </div>
            </div>
            <draggable ref="listBodyRef" class="sd-list-body" :list="modelValue" item-key="__uid" handle=".sd-handle" @end="emitChange">
                <template #item="{ element: group, index }">
                    <div :class="['sd-item', {active: index === activeIndex}]" @click="activeIndex = index">
                        <span class="sd-handle">⠿</span>
                        <div class="sd-item-main">
                            <div class="sd-item-title">{{ group.title || '未命名' }}</div>
                            <div class="sd-item-sub">{{ group.icons.length }}</div>
                        </div>
                        <SdIconBtn
                            kind="delete"
                            danger
                            :on-light="index === activeIndex"
                            @click.stop="askRemoveGroup($event, index)"
                        />
                    </div>
                </template>
            </draggable>
        </aside>

        <section class="sd-pane sd-detail" v-if="group">
            <div class="sd-form">
                <div class="sd-form-row">
                    <div>
                        <label>分组标题</label>
                        <input v-model="group.title" type="text" @change="emitChange">
                    </div>
                    <div>
                        <label>副标题</label>
                        <input v-model="group.subtitle" type="text" @change="emitChange">
                    </div>
                </div>
            </div>

            <div class="sd-toolbar">
                <span>{{ group.icons.length }} 个图标</span>
                <button type="button" class="sd-btn primary" @click="addIcon">添加</button>
            </div>

            <draggable class="sd-icon-grid" :list="group.icons" item-key="__uid" handle=".sd-handle" @end="emitChange">
                <template #item="{ element: icon, index }">
                    <div class="sd-icon-row">
                        <span class="sd-handle">⠿</span>
                        <QiniuImageField v-model="icon.icon" store-key-only variant="icon" hide-url @update:modelValue="emitChange"/>
                        <div class="sd-form sd-icon-fields">
                            <div>
                                <label>名称</label>
                                <input v-model="icon.name" type="text" @change="emitChange">
                            </div>
                            <div>
                                <label>链接</label>
                                <textarea v-model="icon.pageLink" rows="2" @change="emitChange"/>
                            </div>
                            <div class="sd-flags">
                                <label :class="['sd-flag', {on: icon.isNew}]"><input v-model="icon.isNew" type="checkbox" @change="emitChange"> NEW</label>
                                <label :class="['sd-flag', {on: icon.noPadding}]"><input v-model="icon.noPadding" type="checkbox" @change="emitChange"> 无边距</label>
                                <label :class="['sd-flag', {on: icon.isBgBlack}]"><input v-model="icon.isBgBlack" type="checkbox" @change="emitChange"> 黑底</label>
                                <label :class="['sd-flag', {on: icon.noRadius}]"><input v-model="icon.noRadius" type="checkbox" @change="emitChange"> 无圆角</label>
                            </div>
                        </div>
                        <SdIconBtn kind="delete" danger title="删除图标" @click="askRemoveIcon($event, index)"/>
                    </div>
                </template>
            </draggable>
        </section>

        <section class="sd-pane sd-detail sd-empty" v-else>先添加一个分组</section>

        <ConfirmNearToast
            v-model="confirmShow"
            :title="confirmTitle"
            :x="confirmPos.x"
            :y="confirmPos.y"
            @confirm="doPendingRemove"
        />
    </div>
</template>

<script lang="ts" setup>
import {computed, ref, watch} from 'vue'
import draggable from 'vuedraggable'
import ConfirmNearToast from '@/view/SiteData/ConfirmNearToast.vue'
import QiniuImageField from '@/view/SiteData/QiniuImageField.vue'
import SdIconBtn from '@/view/SiteData/SdIconBtn.vue'
import {createEmptyIcon, createEmptyIconGroup, IconGroupEntity} from '@/view/SiteData/siteData.ts'

const props = defineProps<{ modelValue: Array<IconGroupEntity> }>()
const emit = defineEmits<{ 'update:modelValue': [value: Array<IconGroupEntity>] }>()

const activeIndex = ref(0)
const listBodyRef = ref<{ $el?: HTMLElement } | HTMLElement | null>(null)
const group = computed(() => props.modelValue[activeIndex.value] || null)

const confirmShow = ref(false)
const confirmTitle = ref('确认删除')
const confirmPos = ref({x: 0, y: 0})
const pendingRemove = ref<{type: 'group' | 'icon', index: number} | null>(null)

watch(() => props.modelValue.length, (len) => {
    if (activeIndex.value >= len) activeIndex.value = Math.max(0, len - 1)
})

function emitChange() {
    emit('update:modelValue', props.modelValue)
}

function scrollListTop() {
    const raw = listBodyRef.value
    const el = (raw && '$el' in raw ? raw.$el : raw) as HTMLElement | null
    if (el) el.scrollTop = 0
}

function addGroup() {
    props.modelValue.push(createEmptyIconGroup())
    activeIndex.value = props.modelValue.length - 1
    emitChange()
}

function askRemoveGroup(event: MouseEvent, index: number) {
    const row = props.modelValue[index]
    if (!row) return
    pendingRemove.value = {type: 'group', index}
    confirmTitle.value = '确认删除'
    confirmPos.value = {x: event.clientX, y: event.clientY}
    confirmShow.value = true
}

function askRemoveIcon(event: MouseEvent, index: number) {
    const row = group.value?.icons[index]
    if (!row) return
    pendingRemove.value = {type: 'icon', index}
    confirmTitle.value = '确认删除'
    confirmPos.value = {x: event.clientX, y: event.clientY}
    confirmShow.value = true
}

function doPendingRemove() {
    const pending = pendingRemove.value
    pendingRemove.value = null
    if (!pending) return
    if (pending.type === 'group') {
        props.modelValue.splice(pending.index, 1)
        if (activeIndex.value >= props.modelValue.length) {
            activeIndex.value = Math.max(0, props.modelValue.length - 1)
        } else if (pending.index < activeIndex.value) {
            activeIndex.value -= 1
        }
        emitChange()
        return
    }
    group.value?.icons.splice(pending.index, 1)
    emitChange()
}

function addIcon() {
    group.value?.icons.unshift(createEmptyIcon())
    emitChange()
}
</script>
