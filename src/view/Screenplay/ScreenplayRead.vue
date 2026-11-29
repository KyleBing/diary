<template>
    <PageHeader :title="detail?.title || '剧本'" :subtitle="subtitle">
        <div class="sp-read-actions" v-if="detail">
            <span v-for="item in VIEW_OPTION_ITEMS" :key="item.key"
                  :class="['sp-read-check', {active: viewOptions[item.key]}]"
                  @click="viewOptions[item.key] = !viewOptions[item.key]">{{ item.label }}</span>
            <TabIcon icon="编辑" title="编辑" @click="router.push({name: 'ScreenplayEdit', params: {id: detail.id}})"/>
            <TabIcon icon="分享" title="打印 / 导出 PDF" @click="refPages?.print(detail.title)"/>
        </div>
    </PageHeader>
    <div class="sp-read-container" :style="{height: `${projectStore.insets.heightPanel}px`}">
        <div v-if="isLoading" class="pt-8 pb-8">
            <Loading :loading="true"/>
        </div>
        <ScreenplayPages v-else-if="detail"
                         ref="refPages"
                         :parsed="parsed"
                         :stats="stats"
                         :meta="meta"
                         :options="viewOptions"
                         :scrollable="true"/>
    </div>
</template>

<script lang="ts" setup>
import {computed, onMounted, ref, watch} from "vue";
import {useRoute, useRouter} from "vue-router";
import PageHeader from "@/framework/pageHeader/PageHeader.vue";
import TabIcon from "@/components/TabIcon.vue";
import Loading from "@/components/Loading.vue";
import screenplayApi from "@/api/screenplayApi.ts";
import {useProjectStore} from "@/pinia/useProjectStore.ts";
import ScreenplayPages from "@/view/Screenplay/ScreenplayPages.vue";
import {
    loadViewOptions,
    saveViewOptions,
    ScreenplayDetailEntity,
    ScreenplayPagesMeta,
    ScreenplayViewOptions,
} from "@/view/Screenplay/Screenplay.ts";
import {analyzeScreenplay, buildBlocks, paginate, parseScreenplay} from "@/view/Screenplay/screenplayParser.ts";

const route = useRoute()
const router = useRouter()
const projectStore = useProjectStore()

const VIEW_OPTION_ITEMS: { key: keyof ScreenplayViewOptions, label: string }[] = [
    {key: 'sceneNumbers', label: '场次号'},
    {key: 'titlePage', label: '标题页'},
    {key: 'synopsisPage', label: '梗概页'},
    {key: 'castPage', label: '人物表'},
]

const isLoading = ref(false)
const detail = ref<ScreenplayDetailEntity | null>(null)
const refPages = ref<InstanceType<typeof ScreenplayPages>>()
// 阅读模式不显示写作备注，保存选项时保留编辑器里的备注开关
const savedNotes = loadViewOptions().notes
const viewOptions = ref<ScreenplayViewOptions>({...loadViewOptions(), notes: false})
watch(viewOptions, value => saveViewOptions({...value, notes: savedNotes}), {deep: true})

const parsed = computed(() => parseScreenplay(detail.value?.content || ''))
const stats = computed(() => analyzeScreenplay(parsed.value))
const pageCount = computed(() => parsed.value.elements.length ? paginate(buildBlocks(parsed.value.elements, false)).length : 0)

const meta = computed<ScreenplayPagesMeta>(() => ({
    title: detail.value?.title || '',
    author: detail.value?.author || '',
    genre: detail.value?.genre || '',
    logline: detail.value?.logline || '',
    synopsis: detail.value?.synopsis || '',
    contact: detail.value?.contact || '',
    dateModify: detail.value?.date_modify,
}))

const subtitle = computed(() => {
    if (!detail.value) return ''
    return `${stats.value.scenes.length} 场 · ${stats.value.words} 字 · ${pageCount.value} 页 · 约 ${pageCount.value} 分钟`
})

onMounted(() => {
    const id = Number(route.params.id) || 0
    if (!id) {
        router.replace({name: 'Screenplay'})
        return
    }
    isLoading.value = true
    screenplayApi
        .detail({id})
        .then(res => detail.value = res.data as ScreenplayDetailEntity)
        .catch(() => router.replace({name: 'Screenplay'}))
        .finally(() => isLoading.value = false)
})
</script>

<style lang="scss" scoped>
@use "sass:color" as color;
@use "../../scss/plugin" as *;

.sp-read-actions{
    display: flex;
    align-items: center;
    gap: 12px;
}
// 显示选项开关
.sp-read-check{
    padding: 0 10px;
    height: 24px;
    line-height: 24px;
    font-size: $fz-small;
    color: color.adjust(white, $alpha: -0.4);
    background-color: color.adjust(white, $alpha: -0.92);
    border-radius: 12px;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
    &.active{
        color: $text-title;
        background-color: $color-main;
    }
}
.sp-read-container{
    overflow: hidden;
    border-radius: $radius-whole-ui;
    background-color: #e9e9ec;
}

@media (max-width: $grid-separate-width-sm) {
    .sp-read-check{
        display: none;
    }
}

@media (prefers-color-scheme: dark) {
    .sp-read-container{
        background-color: #1f1f22;
    }
}
</style>
