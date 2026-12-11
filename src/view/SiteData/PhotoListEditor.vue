<template>
    <div class="sd-photos">
        <div class="sd-toolbar">
            <span>{{ modelValue.length }} 张 · 点图片即可更换</span>
            <div class="sd-list-actions">
                <button type="button" class="sd-btn" @click="triggerBatch">批量上传</button>
                <button type="button" class="sd-btn primary" @click="addPhoto">添加</button>
            </div>
        </div>
        <input ref="batchInputRef" class="hidden-input" type="file" accept="image/*" multiple @change="onBatchChange">

        <draggable class="sd-photo-grid" :list="modelValue" item-key="__uid" handle=".sd-handle" @end="emitChange">
            <template #item="{ element: photo, index }">
                <div class="sd-photo">
                    <QiniuImageField v-model="photo.value" variant="photo" hide-url @update:modelValue="emitChange"/>
                    <textarea v-model="photo.note" rows="2" placeholder="备注" @change="emitChange"/>
                    <div class="sd-photo-ops">
                        <span class="sd-handle">⠿</span>
                        <SdIconBtn kind="delete" danger title="删除照片" @click="askRemove($event, index)"/>
                    </div>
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
import * as qiniu from 'qiniu-js'
import draggable from 'vuedraggable'
import fileApi from '@/api/fileApi.ts'
import {useSystemConfigStore} from '@/pinia/useSystemConfigStore.ts'
import {popMessage} from '@/utility.ts'
import ConfirmNearToast from '@/view/SiteData/ConfirmNearToast.vue'
import QiniuImageField from '@/view/SiteData/QiniuImageField.vue'
import SdIconBtn from '@/view/SiteData/SdIconBtn.vue'
import {createEmptyPhoto, PhotoEntity} from '@/view/SiteData/siteData.ts'

const props = defineProps<{ modelValue: Array<PhotoEntity> }>()
const emit = defineEmits<{ 'update:modelValue': [value: Array<PhotoEntity>] }>()

const systemConfigStore = useSystemConfigStore()
const batchInputRef = ref<HTMLInputElement>()
const confirmShow = ref(false)
const confirmTitle = ref('确认删除')
const confirmPos = ref({x: 0, y: 0})
const pendingRemoveIndex = ref(-1)

function emitChange() {
    emit('update:modelValue', props.modelValue)
}

function addPhoto() {
    props.modelValue.unshift(createEmptyPhoto())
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
