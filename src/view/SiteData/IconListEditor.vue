<template>
    <div class="sd-board is-icons">
        <aside class="sd-pane sd-list">
            <div class="sd-list-head">
                <span>分组 {{ modelValue.length }}</span>
                <div class="sd-list-actions">
                    <button type="button" class="sd-btn" title="回到顶部" @click="scrollListTop">到顶</button>
                    <button type="button" class="sd-btn" @click="addGroup">添加</button>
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
                <div>
                    <button type="button" class="sd-btn" @click="addIcon">添加图标</button>
                    <button type="button" class="sd-btn danger" @click="removeGroup">删除分组</button>
                </div>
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
                                <input v-model="icon.pageLink" type="text" @change="emitChange">
                            </div>
                            <div class="sd-flags">
                                <label :class="['sd-flag', {on: icon.isNew}]"><input v-model="icon.isNew" type="checkbox" @change="emitChange"> NEW</label>
                                <label :class="['sd-flag', {on: icon.noPadding}]"><input v-model="icon.noPadding" type="checkbox" @change="emitChange"> 无边距</label>
                                <label :class="['sd-flag', {on: icon.isBgBlack}]"><input v-model="icon.isBgBlack" type="checkbox" @change="emitChange"> 黑底</label>
                                <label :class="['sd-flag', {on: icon.noRadius}]"><input v-model="icon.noRadius" type="checkbox" @change="emitChange"> 无圆角</label>
                            </div>
                        </div>
                        <button type="button" class="sd-btn danger" @click="removeIcon(index)">删除</button>
                    </div>
                </template>
            </draggable>
        </section>

        <section class="sd-pane sd-detail sd-empty" v-else>先添加一个分组</section>
    </div>
</template>

<script lang="ts" setup>
import {computed, ref, watch} from 'vue'
import draggable from 'vuedraggable'
import QiniuImageField from '@/view/SiteData/QiniuImageField.vue'
import {createEmptyIcon, createEmptyIconGroup, IconGroupEntity} from '@/view/SiteData/siteData.ts'

const props = defineProps<{ modelValue: Array<IconGroupEntity> }>()
const emit = defineEmits<{ 'update:modelValue': [value: Array<IconGroupEntity>] }>()

const activeIndex = ref(0)
const listBodyRef = ref<{ $el?: HTMLElement } | HTMLElement | null>(null)
const group = computed(() => props.modelValue[activeIndex.value] || null)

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

function removeGroup() {
    if (!group.value) return
    if (!confirm(`删除分组「${group.value.title}」？`)) return
    props.modelValue.splice(activeIndex.value, 1)
    emitChange()
}

function addIcon() {
    group.value?.icons.unshift(createEmptyIcon())
    emitChange()
}

function removeIcon(index: number) {
    group.value?.icons.splice(index, 1)
    emitChange()
}
</script>
