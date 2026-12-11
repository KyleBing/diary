<template>
    <div class="sd-table">
        <div class="sd-toolbar">
            <span>{{ modelValue.length }} 条</span>
            <button type="button" class="sd-btn primary" @click="addItem">添加</button>
        </div>
        <draggable :list="modelValue" item-key="__uid" handle=".sd-handle" @end="emitChange">
            <template #item="{ element: item, index }">
                <div class="sd-table-row">
                    <span class="sd-handle">⠿</span>
                    <button type="button" :class="['sd-flag', {on: item.isNew}]" @click="setNew(index)">NEW</button>
                    <input v-model="item.link" type="text" placeholder="分享链接" @change="emitChange">
                    <input v-model="item.name" type="text" placeholder="26年12月" @change="emitChange">
                    <SdIconBtn kind="delete" danger title="删除" @click="askRemove($event, index)"/>
                </div>
            </template>
        </draggable>

        <ConfirmNearToast
            v-model="confirmShow"
            :title="confirmTitle"
            :x="confirmPos.x"
            :y="confirmPos.y"
            @confirm="doRemove"
        />
    </div>
</template>

<script lang="ts" setup>
import {ref} from 'vue'
import draggable from 'vuedraggable'
import ConfirmNearToast from '@/view/SiteData/ConfirmNearToast.vue'
import SdIconBtn from '@/view/SiteData/SdIconBtn.vue'
import {createEmptyMusicVip, MusicVipEntity} from '@/view/SiteData/siteData.ts'

const props = defineProps<{ modelValue: Array<MusicVipEntity> }>()
const emit = defineEmits<{ 'update:modelValue': [value: Array<MusicVipEntity>] }>()

const confirmShow = ref(false)
const confirmTitle = ref('确认删除')
const confirmPos = ref({x: 0, y: 0})
const pendingRemoveIndex = ref(-1)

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

function askRemove(event: MouseEvent, index: number) {
    const row = props.modelValue[index]
    if (!row) return
    pendingRemoveIndex.value = index
    confirmTitle.value = '确认删除'
    confirmPos.value = {x: event.clientX, y: event.clientY}
    confirmShow.value = true
}

function doRemove() {
    const index = pendingRemoveIndex.value
    pendingRemoveIndex.value = -1
    if (index < 0 || index >= props.modelValue.length) return
    props.modelValue.splice(index, 1)
    emitChange()
}
</script>
