<template>
    <div class="sd-photos">
        <div class="sd-toolbar">
            <span>{{ modelValue.length }} 张 · 点图片即可更换</span>
            <div>
                <button type="button" class="sd-btn" @click="triggerBatch">批量上传</button>
                <button type="button" class="sd-btn" @click="addPhoto">添加</button>
            </div>
        </div>
        <input ref="batchInputRef" class="hidden-input" type="file" accept="image/*" multiple @change="onBatchChange">

        <draggable class="sd-photo-grid" :list="modelValue" item-key="__uid" handle=".sd-handle" @end="emitChange">
            <template #item="{ element: photo, index }">
                <div class="sd-photo">
                    <QiniuImageField v-model="photo.value" variant="photo" hide-url @update:modelValue="emitChange"/>
                    <input v-model="photo.note" type="text" placeholder="备注" @change="emitChange">
                    <div class="sd-photo-ops">
                        <span class="sd-handle">⠿</span>
                        <button type="button" class="sd-btn danger" @click="removePhoto(index)">删除</button>
                    </div>
                </div>
            </template>
        </draggable>
    </div>
</template>

<script lang="ts" setup>
import {ref} from 'vue'
import * as qiniu from 'qiniu-js'
import draggable from 'vuedraggable'
import fileApi from '@/api/fileApi.ts'
import {useSystemConfigStore} from '@/pinia/useSystemConfigStore.ts'
import {popMessage} from '@/utility.ts'
import QiniuImageField from '@/view/SiteData/QiniuImageField.vue'
import {createEmptyPhoto, PhotoEntity} from '@/view/SiteData/siteData.ts'

const props = defineProps<{ modelValue: Array<PhotoEntity> }>()
const emit = defineEmits<{ 'update:modelValue': [value: Array<PhotoEntity>] }>()

const systemConfigStore = useSystemConfigStore()
const batchInputRef = ref<HTMLInputElement>()

function emitChange() {
    emit('update:modelValue', props.modelValue)
}

function addPhoto() {
    props.modelValue.unshift(createEmptyPhoto())
    emitChange()
}

function removePhoto(index: number) {
    props.modelValue.splice(index, 1)
    emitChange()
}

function triggerBatch() {
    batchInputRef.value?.click()
}

async function onBatchChange(event: Event) {
    const input = event.target as HTMLInputElement
    const files = Array.from(input.files || [])
    input.value = ''
    if (!files.length) return

    const bucket = systemConfigStore.config.qiniu_bucket_name
    const baseUrl = (systemConfigStore.config.qiniu_img_base_url || 'https://diary-container.kylebing.cn/').replace(/\/?$/, '/')
    if (!bucket) {
        popMessage('danger', '未配置七牛 Bucket')
        return
    }

    try {
        const tokenRes = await fileApi.getUploadToken({bucket})
        let count = 0
        for (const file of files) {
            if (!/^image\//.test(file.type)) continue
            const key = await uploadOne(file, tokenRes.data)
            props.modelValue.unshift({
                ...createEmptyPhoto(),
                value: baseUrl + key,
                note: file.name.replace(/\.[^.]+$/, ''),
            })
            count += 1
        }
        emitChange()
        popMessage('success', `已上传 ${count} 张`, null, 1.2)
    } catch (err: any) {
        popMessage('danger', err?.message || '批量上传失败')
    }
}

function uploadOne(file: File, token: string): Promise<string> {
    return new Promise((resolve, reject) => {
        qiniu.upload(file, null, token, {}, {}).subscribe({
            next() {},
            error(err: Error) { reject(err) },
            complete(res: {key: string}) { resolve(res.key) },
        })
    })
}
</script>
