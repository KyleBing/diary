<template>
    <div :class="['sd-img', `is-${variant}`]">
        <div class="preview" v-if="previewUrl" :title="uploading ? `上传中 ${progress}%` : '点击更换'" @click="triggerPick">
            <img :src="previewUrl" alt="" referrerpolicy="no-referrer">
        </div>
        <div class="preview empty" v-else @click="triggerPick">
            {{ uploading ? `${progress}%` : '上传' }}
        </div>
        <input ref="inputRef" class="hidden-input" type="file" accept="image/*" @change="onFileChange">
        <!-- 电影海报链接较长，用两行 textarea -->
        <textarea
            v-if="!hideUrl && variant === 'poster'"
            class="url-input"
            rows="2"
            :value="modelValue"
            placeholder="图片地址"
            @change="onManualInput"
        />
        <input
            v-else-if="!hideUrl"
            class="url-input"
            type="text"
            :value="modelValue"
            placeholder="图片地址"
            @change="onManualInput"
        >
    </div>
</template>

<script lang="ts" setup>
import * as qiniu from 'qiniu-js'
import {computed, ref} from 'vue'
import fileApi from '@/api/fileApi.ts'
import {useSystemConfigStore} from '@/pinia/useSystemConfigStore.ts'
import {popMessage} from '@/utility.ts'
import {resolveQiniuUrl, toQiniuKey} from '@/view/SiteData/siteData.ts'

const props = withDefaults(defineProps<{
    modelValue: string
    storeKeyOnly?: boolean
    hideUrl?: boolean
    variant?: 'default' | 'icon' | 'poster' | 'photo'
    maxSizeMb?: number
}>(), {
    storeKeyOnly: false,
    hideUrl: false,
    variant: 'default',
    maxSizeMb: 8,
})

const emit = defineEmits<{
    'update:modelValue': [value: string]
}>()

const systemConfigStore = useSystemConfigStore()
const inputRef = ref<HTMLInputElement>()
const uploading = ref(false)
const progress = ref(0)

const baseUrl = computed(() => systemConfigStore.config.qiniu_img_base_url || 'https://diary-container.kylebing.cn/')

const previewUrl = computed(() => {
    const url = resolveQiniuUrl(props.modelValue, baseUrl.value)
    if (!url) return ''
    if (props.variant === 'poster') return url
    const clean = url.split('?')[0]
    const size = props.variant === 'icon' ? 128 : 240
    return `${clean}?imageView2/1/w/${size}/h/${size}/q/80`
})

function triggerPick() {
    if (uploading.value) return
    inputRef.value?.click()
}

function onManualInput(event: Event) {
    const value = ((event.target as HTMLInputElement | HTMLTextAreaElement).value || '').trim()
    if (!value) {
        emit('update:modelValue', '')
        return
    }
    emit('update:modelValue', props.storeKeyOnly ? toQiniuKey(value, baseUrl.value) : value)
}

function onFileChange(event: Event) {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    if (!/^image\//.test(file.type)) {
        popMessage('warning', '请选择图片文件')
        return
    }
    if (file.size > props.maxSizeMb * 1024 * 1024) {
        popMessage('warning', `图片应小于 ${props.maxSizeMb}M`)
        return
    }
    const bucket = systemConfigStore.config.qiniu_bucket_name
    if (!bucket) {
        popMessage('danger', '未配置七牛 Bucket')
        return
    }
    uploading.value = true
    progress.value = 0
    fileApi.getUploadToken({bucket}).then(res => {
        qiniu.upload(file, null, res.data, {}, {}).subscribe({
            next(info: {total: {percent: number}}) {
                progress.value = Math.round(info.total.percent || 0)
            },
            error(err: Error) {
                uploading.value = false
                popMessage('danger', err.message || '上传失败')
            },
            complete(result: {key: string}) {
                uploading.value = false
                const fullUrl = baseUrl.value.replace(/\/?$/, '/') + result.key
                emit('update:modelValue', props.storeKeyOnly ? result.key : fullUrl)
            },
        })
    }).catch(() => {
        uploading.value = false
        popMessage('danger', '获取上传 token 失败')
    })
}
</script>
