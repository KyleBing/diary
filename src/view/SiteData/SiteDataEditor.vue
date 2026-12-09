<template>
    <PageHeader title="站点数据">
        <template #after-title>
            <div class="sd-tabs" v-if="!projectStore.isInMobileMode">
                <button
                    v-for="tab in SITE_DATA_TABS"
                    :key="tab.key"
                    type="button"
                    :class="['sd-tab', {active: activeTab === tab.key}]"
                    @click="switchTab(tab.key)"
                >
                    {{ tab.label }}
                    <span v-if="dirtyMap[tab.key]" class="sd-dirty"/>
                </button>
            </div>
            <!-- 日记名：紧挨 tabs 右侧，靠左显示 -->
            <div class="sd-subtitle" v-if="headerSubtitle">{{ headerSubtitle }}</div>
        </template>
        <template v-if="!projectStore.isInMobileMode">
            <div class="sd-header-actions">
                <button type="button" class="sd-header-btn" @click="reloadCurrent">重载</button>
                <button type="button" class="sd-header-btn primary" title="⌘S / Ctrl+S" @click="saveCurrent">
                    {{ saving ? '保存中…' : (isCreateMode ? '创建并保存' : '保存') }}
                </button>
            </div>
        </template>
    </PageHeader>

    <MenuPanelContainer no-padding>
        <div v-if="projectStore.isInMobileMode" class="sd-tip">仅 PC 可用</div>
        <template v-else>
            <div v-if="loading" class="pt-8 pb-8"><Loading :loading="loading"/></div>
            <div v-else-if="loadError && !isCreateMode" class="sd-tip">
                <p>{{ loadError }}</p>
                <p>找不到标题含「{{ currentKeyword }}」的日记</p>
                <div class="sd-tip-actions">
                    <ButtonSmall @click="reloadCurrent">重试</ButtonSmall>
                    <ButtonSmall @click="startCreateMode">新建日记</ButtonSmall>
                </div>
            </div>
            <div v-else class="sd-fill">
                <IconListEditor v-if="activeTab === 'iconList'" v-model="iconGroups" @update:modelValue="markDirty('iconList')"/>
                <MovieShareEditor v-else-if="activeTab === 'movieShare'" v-model="movies" @update:modelValue="markDirty('movieShare')"/>
                <MusicVipEditor v-else-if="activeTab === 'musicVip'" v-model="musicVipList" @update:modelValue="markDirty('musicVip')"/>
                <PhotoListEditor v-else-if="activeTab === 'photos'" v-model="photos" @update:modelValue="markDirty('photos')"/>
                <TimelineEditor
                    v-else-if="activeTab === 'timeline'"
                    v-model:items="timelineItems"
                    v-model:categories="timelineCategories"
                    @update:items="markDirty('timeline')"
                    @update:categories="markDirty('timeline')"
                />
            </div>
        </template>
    </MenuPanelContainer>
</template>

<script lang="ts" setup>
import {computed, onMounted, onUnmounted, reactive, ref, watch} from 'vue'
import {useRouter} from 'vue-router'
import ButtonSmall from '@/components/ButtonSmall.vue'
import Loading from '@/components/Loading.vue'
import PageHeader from '@/framework/pageHeader/PageHeader.vue'
import MenuPanelContainer from '@/framework/MenuPanelContainer.vue'
import diaryApi from '@/api/diaryApi.ts'
import {useProjectStore} from '@/pinia/useProjectStore.ts'
import {useSystemConfigStore} from '@/pinia/useSystemConfigStore.ts'
import {dateFormatter, popMessage} from '@/utility.ts'
import {
    DiarySubmitEntity,
    EntityDiaryFromServer,
} from '@/view/DiaryList/Diary.ts'
import IconListEditor from '@/view/SiteData/IconListEditor.vue'
import MovieShareEditor from '@/view/SiteData/MovieShareEditor.vue'
import MusicVipEditor from '@/view/SiteData/MusicVipEditor.vue'
import PhotoListEditor from '@/view/SiteData/PhotoListEditor.vue'
import TimelineEditor from '@/view/SiteData/TimelineEditor.vue'
import {
    IconGroupEntity,
    MovieEntity,
    MusicVipEntity,
    PhotoEntity,
    SITE_DATA_KEYWORDS,
    SITE_DATA_TABS,
    SiteDataTabKey,
    SiteDiaryMeta,
    TimelineCategoryEntity,
    TimelineItemEntity,
    parseJsonArrayContent,
    parseMusicVipContent,
    parseTimelineContent,
    prettyJson,
    serializeMusicVipContent,
    serializeTimelineContent,
    stripInternalFields,
    withUidIconGroups,
    withUidList,
} from '@/view/SiteData/siteData.ts'

const projectStore = useProjectStore()
const systemConfigStore = useSystemConfigStore()
const router = useRouter()

const activeTab = ref<SiteDataTabKey>('iconList')
const loading = ref(false)
const saving = ref(false)
const loadError = ref('')

const metaMap = reactive<Partial<Record<SiteDataTabKey, SiteDiaryMeta>>>({})
const dirtyMap = reactive<Record<SiteDataTabKey, boolean>>({
    iconList: false,
    movieShare: false,
    musicVip: false,
    photos: false,
    timeline: false,
})
const loadedMap = reactive<Record<SiteDataTabKey, boolean>>({
    iconList: false,
    movieShare: false,
    musicVip: false,
    photos: false,
    timeline: false,
})

const iconGroups = ref<IconGroupEntity[]>([])
const movies = ref<MovieEntity[]>([])
const musicVipList = ref<MusicVipEntity[]>([])
const photos = ref<PhotoEntity[]>([])
const timelineItems = ref<TimelineItemEntity[]>([])
const timelineCategories = ref<TimelineCategoryEntity[]>([])

const currentKeyword = computed(() => SITE_DATA_KEYWORDS[activeTab.value])
const currentMeta = computed(() => metaMap[activeTab.value])
const isCreateMode = computed(() => !!currentMeta.value && currentMeta.value.id < 0)
const headerSubtitle = computed(() => {
    const title = currentMeta.value?.title || ''
    if (projectStore.isInMobileMode) return '仅 PC'
    if (isCreateMode.value) return title ? `${title} · 待创建` : '待创建'
    if (dirtyMap[activeTab.value]) return title ? `${title} · 未保存` : '未保存'
    return title
})

// ⌘S / Ctrl+S 保存当前 Tab
function onWindowKeydown(event: KeyboardEvent) {
    if (!(event.metaKey || event.ctrlKey)) return
    if (event.key.toLowerCase() !== 's') return
    event.preventDefault()
    if (projectStore.isInMobileMode || loading.value || saving.value) return
    if (!currentMeta.value && !isCreateMode.value) return
    saveCurrent()
}

onMounted(async () => {
    // 清掉编辑页残留的 window.onkeydown，避免 Ctrl+S 同时保存日记
    window.onkeydown = null
    window.addEventListener('keydown', onWindowKeydown)
    await systemConfigStore.fetchConfig()
    if (projectStore.isInMobileMode) return
    await loadTab(activeTab.value)
})

onUnmounted(() => {
    window.removeEventListener('keydown', onWindowKeydown)
})

watch(() => projectStore.isInMobileMode, (mobile) => {
    if (mobile) {
        // 缩到移动端时离开本页，避免误操作
        router.replace({name: 'EditNew'})
    }
})

function markDirty(tab: SiteDataTabKey) {
    dirtyMap[tab] = true
}

function switchTab(tab: SiteDataTabKey) {
    if (tab === activeTab.value) return
    if (dirtyMap[activeTab.value] && !confirm('当前页有未保存修改，切换将保留在内存中，确定切换？')) {
        return
    }
    activeTab.value = tab
    if (!loadedMap[tab] && !metaMap[tab]) {
        loadTab(tab)
    }
}

async function reloadCurrent() {
    if (dirtyMap[activeTab.value] && !confirm('放弃未保存修改并重新加载？')) return
    await loadTab(activeTab.value, true)
}

async function loadTab(tab: SiteDataTabKey, force = false) {
    if (projectStore.isInMobileMode) return
    loading.value = true
    loadError.value = ''
    try {
        const res = await diaryApi.getDiaryWithTitleKeyword({
            keyword: SITE_DATA_KEYWORDS[tab],
        })
        applyDiary(tab, res.data)
        loadedMap[tab] = true
        dirtyMap[tab] = false
    } catch (err: any) {
        loadError.value = err?.message || '加载失败'
        if (force) {
            loadedMap[tab] = false
            delete metaMap[tab]
        }
    } finally {
        loading.value = false
    }
}

// 找不到日记时进入新建态，首次保存会创建公开日记
function startCreateMode() {
    const tab = activeTab.value
    metaMap[tab] = {
        id: -1,
        title: SITE_DATA_KEYWORDS[tab],
        category: 'life',
        temperature: 0,
        temperature_outside: 0,
        weather: 'sunny',
        is_public: 1,
        is_markdown: 0,
        date: new Date().toISOString(),
    }
    if (tab === 'iconList') iconGroups.value = []
    else if (tab === 'movieShare') movies.value = []
    else if (tab === 'musicVip') musicVipList.value = []
    else if (tab === 'photos') photos.value = []
    else if (tab === 'timeline') {
        // 新建时带上默认分类定义
        const empty = parseTimelineContent('')
        timelineCategories.value = empty.categories
        timelineItems.value = empty.items
    }
    loadedMap[tab] = true
    dirtyMap[tab] = true
    loadError.value = ''
}

function applyDiary(tab: SiteDataTabKey, diary: EntityDiaryFromServer) {
    metaMap[tab] = {
        id: diary.id,
        title: diary.title,
        category: diary.category,
        temperature: diary.temperature,
        temperature_outside: diary.temperature_outside,
        weather: diary.weather,
        is_public: diary.is_public,
        is_markdown: diary.is_markdown,
        date: diary.date,
    }

    try {
        if (tab === 'iconList') {
            iconGroups.value = withUidIconGroups(parseJsonArrayContent(diary.content, []))
        } else if (tab === 'movieShare') {
            movies.value = withUidList(parseJsonArrayContent(diary.content, []))
        } else if (tab === 'musicVip') {
            musicVipList.value = withUidList(parseMusicVipContent(diary.content || ''))
        } else if (tab === 'photos') {
            photos.value = withUidList(parseJsonArrayContent(diary.content, []))
        } else if (tab === 'timeline') {
            // 兼容旧版纯数组；新版为 {categories, items}
            const timeline = parseTimelineContent(diary.content || '')
            timelineCategories.value = timeline.categories
            timelineItems.value = withUidList(timeline.items)
        }
    } catch (err: any) {
        throw new Error(err?.message || '解析日记内容失败')
    }
}

function buildContent(tab: SiteDataTabKey): string {
    if (tab === 'iconList') {
        return prettyJson(stripInternalFields(iconGroups.value))
    }
    if (tab === 'movieShare') {
        return prettyJson(stripInternalFields(movies.value))
    }
    if (tab === 'musicVip') {
        return serializeMusicVipContent(stripInternalFields(musicVipList.value))
    }
    if (tab === 'timeline') {
        return serializeTimelineContent({
            categories: timelineCategories.value,
            items: timelineItems.value,
        })
    }
    return prettyJson(stripInternalFields(photos.value))
}

async function saveCurrent() {
    const meta = metaMap[activeTab.value]
    if (!meta) {
        popMessage('warning', '尚未加载日记数据')
        return
    }

    let content = ''
    try {
        content = buildContent(activeTab.value)
        // 再校验一遍 JSON（网易云除外）
        if (activeTab.value !== 'musicVip') {
            JSON.parse(content)
        }
    } catch (err: any) {
        popMessage('danger', err?.message || '内容序列化失败')
        return
    }

    const requestData: DiarySubmitEntity = {
        id: meta.id,
        title: meta.title || SITE_DATA_KEYWORDS[activeTab.value],
        content,
        category: meta.category,
        temperature: meta.temperature,
        temperature_outside: meta.temperature_outside,
        weather: meta.weather,
        is_public: meta.is_public,
        is_markdown: meta.is_markdown,
        date: dateFormatter(new Date(meta.date)),
    }

    saving.value = true
    try {
        if (meta.id < 0) {
            const res = await diaryApi.add(requestData)
            meta.id = res.data.id
            dirtyMap[activeTab.value] = false
            popMessage('success', res.message || '已创建并保存', null, 1.2)
        } else {
            const res = await diaryApi.modify(requestData)
            dirtyMap[activeTab.value] = false
            popMessage('success', res.message || '已保存', null, 1.2)
        }
    } catch (err: any) {
        popMessage('danger', err?.message || '保存失败')
    } finally {
        saving.value = false
    }
}
</script>

<style lang="scss" scoped>
@use "./site-data" as *;

.sd-tip-actions{
  display: flex;
  justify-content: center;
  gap: 10px;
  margin-top: 12px;
}
</style>

<style lang="scss">
@use "./site-data-shared" as *;
</style>
