<template>
    <div class="sd-table">
        <div class="sd-toolbar">
            <span>{{ modelValue.length }} 条</span>
            <button type="button" class="sd-btn" @click="addItem">添加到顶部</button>
        </div>
        <draggable :list="modelValue" item-key="__uid" handle=".sd-handle" @end="emitChange">
            <template #item="{ element: item, index }">
                <div class="sd-table-row">
                    <span class="sd-handle">⠿</span>
                    <button type="button" :class="['sd-flag', {on: item.isNew}]" @click="setNew(index)">NEW</button>
                    <input v-model="item.link" type="text" placeholder="分享链接" @change="emitChange">
                    <input v-model="item.name" type="text" placeholder="26年12月" @change="emitChange">
                    <button type="button" class="sd-btn danger" @click="removeItem(index)">删除</button>
                </div>
            </template>
        </draggable>
    </div>
</template>

<script lang="ts" setup>
import draggable from 'vuedraggable'
import {createEmptyMusicVip, MusicVipEntity} from '@/view/SiteData/siteData.ts'

const props = defineProps<{ modelValue: Array<MusicVipEntity> }>()
const emit = defineEmits<{ 'update:modelValue': [value: Array<MusicVipEntity>] }>()

function emitChange() {
    emit('update:modelValue', props.modelValue)
}

function addItem() {
    props.modelValue.forEach(item => { item.isNew = false })
    props.modelValue.unshift(createEmptyMusicVip())
    emitChange()
}

function setNew(index: number) {
    props.modelValue.forEach((item, i) => { item.isNew = i === index })
    emitChange()
}

function removeItem(index: number) {
    props.modelValue.splice(index, 1)
    emitChange()
}
</script>
