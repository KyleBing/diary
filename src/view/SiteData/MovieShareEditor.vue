<template>
    <div class="sd-board is-movies">
        <aside class="sd-pane sd-list">
            <div class="sd-list-head">
                <span>电影 {{ modelValue.length }}</span>
                <div class="sd-list-actions">
                    <button type="button" class="sd-btn" title="回到顶部" @click="scrollListTop">到顶</button>
                    <button type="button" class="sd-btn primary" @click="addMovie">添加</button>
                </div>
            </div>
            <div class="sd-form sd-search-wrap">
                <input v-model.trim="keyword" type="text" placeholder="搜索">
                <span
                    class="sd-search-clear"
                    v-show="keyword.length > 0"
                    title="清空"
                    @mousedown.prevent="keyword = ''"
                >✕</span>
            </div>
            <draggable ref="listBodyRef" class="sd-list-body" :list="modelValue" item-key="__uid" handle=".sd-handle" @end="emitChange">
                <template #item="{ element: movie, index }">
                    <div
                        v-show="match(movie)"
                        :class="['sd-item', {active: index === activeIndex}]"
                        @click="activeIndex = index"
                    >
                        <span class="sd-handle">⠿</span>
                        <img
                            v-if="movie.poster"
                            class="sd-thumb"
                            :src="qiniuListThumbUrl(movie.poster)"
                            alt=""
                            loading="lazy"
                            decoding="async"
                            referrerpolicy="no-referrer"
                        >
                        <div class="sd-item-main">
                            <div class="sd-item-title">
                                <span>{{ movie.title || '未命名' }}</span>
                                <span v-if="movie.isNew" class="sd-new-tag">NEW</span>
                            </div>
                            <div class="sd-item-en" v-if="movie.titleEn">{{ movie.titleEn }}</div>
                            <div class="sd-item-sub">{{ movie.year || '' }}</div>
                        </div>
                        <button
                            v-show="index > 0"
                            type="button"
                            class="sd-btn sd-pin-btn"
                            title="放到列表最上面"
                            @click.stop="pinToTop(index)"
                        >置顶</button>
                        <SdIconBtn
                            kind="delete"
                            danger
                            :on-light="index === activeIndex"
                            @click.stop="askRemove($event, index)"
                        />
                    </div>
                </template>
            </draggable>
        </aside>

        <section class="sd-pane sd-detail" v-if="movie">
            <div class="sd-toolbar">
                <label :class="['sd-flag', {on: movie.isNew}]">
                    <input v-model="movie.isNew" type="checkbox" @change="onToggleNew"> NEW
                </label>
            </div>
            <div class="sd-movie">
                <QiniuImageField v-model="movie.poster" variant="poster" @update:modelValue="emitChange"/>
                <div class="sd-form">
                    <div class="sd-form-row">
                        <div>
                            <label>中文名</label>
                            <input v-model="movie.title" type="text" @change="emitChange">
                        </div>
                        <div>
                            <label>原名</label>
                            <input v-model="movie.titleEn" type="text" @change="emitChange">
                        </div>
                    </div>
                    <div class="sd-form-row">
                        <div>
                            <label>年份</label>
                            <input v-model="movie.year" type="text" @change="emitChange">
                        </div>
                        <div>
                            <label>导演</label>
                            <input v-model="movie.director" type="text" @change="emitChange">
                        </div>
                    </div>
                    <div class="sd-form-row">
                        <div>
                            <label>类型</label>
                            <input :value="tagsText" type="text" placeholder="科幻，冒险" @change="onTags">
                        </div>
                        <div>
                            <label>星级</label>
                            <StarRating v-model="movie.stars" @change="emitChange"/>
                        </div>
                    </div>
                    <div>
                        <label>推荐语</label>
                        <textarea v-model="movie.note" rows="3" @change="emitChange"/>
                    </div>
                    <div>
                        <label>链接</label>
                        <input v-model="movie.link" type="text" @change="emitChange">
                    </div>
                    <div class="sd-form-row">
                        <div>
                            <label>提取码</label>
                            <input v-model="movie.code" type="text" @change="emitChange">
                        </div>
                        <div>
                            <label>片种</label>
                            <select v-model="movie.mediaType" @change="emitChange">
                                <option value="movie">电影</option>
                                <option value="tv">电视剧</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="sd-pane sd-detail sd-empty" v-else>
            <div class="sd-empty-box">
                <p>还没有电影</p>
                <button type="button" class="sd-btn primary" @click="addMovie">添加电影</button>
            </div>
        </section>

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
import {computed, ref, watch} from 'vue'
import draggable from 'vuedraggable'
import ConfirmNearToast from '@/view/SiteData/ConfirmNearToast.vue'
import QiniuImageField from '@/view/SiteData/QiniuImageField.vue'
import SdIconBtn from '@/view/SiteData/SdIconBtn.vue'
import StarRating from '@/view/SiteData/StarRating.vue'
import {createEmptyMovie, MovieEntity, qiniuListThumbUrl} from '@/view/SiteData/siteData.ts'

const props = defineProps<{ modelValue: Array<MovieEntity> }>()
const emit = defineEmits<{ 'update:modelValue': [value: Array<MovieEntity>] }>()

const activeIndex = ref(0)
const keyword = ref('')
const listBodyRef = ref<{ $el?: HTMLElement } | HTMLElement | null>(null)
const movie = computed(() => props.modelValue[activeIndex.value] || null)
const tagsText = computed(() => (movie.value?.tags || []).join('，'))

const confirmShow = ref(false)
const confirmTitle = ref('确认删除')
const confirmPos = ref({x: 0, y: 0})
const pendingRemoveIndex = ref(-1)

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

function match(item: MovieEntity) {
    if (!keyword.value) return true
    const q = keyword.value.toLowerCase()
    return [item.title, item.titleEn, item.director, ...(item.tags || [])]
        .some(text => String(text || '').toLowerCase().includes(q))
}

function addMovie() {
    props.modelValue.forEach(item => { item.isNew = false })
    props.modelValue.unshift(createEmptyMovie())
    activeIndex.value = 0
    emitChange()
}

function pinToTop(index: number) {
    if (index <= 0 || index >= props.modelValue.length) return
    const [item] = props.modelValue.splice(index, 1)
    props.modelValue.unshift(item)
    activeIndex.value = 0
    emitChange()
    scrollListTop()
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
    if (activeIndex.value >= props.modelValue.length) {
        activeIndex.value = Math.max(0, props.modelValue.length - 1)
    } else if (index < activeIndex.value) {
        activeIndex.value -= 1
    }
    emitChange()
}

function onTags(event: Event) {
    if (!movie.value) return
    movie.value.tags = (event.target as HTMLInputElement).value
        .split(/[,，]/).map(s => s.trim()).filter(Boolean)
    emitChange()
}

function onToggleNew() {
    if (!movie.value?.isNew) {
        emitChange()
        return
    }
    props.modelValue.forEach((item, i) => { item.isNew = i === activeIndex.value })
    emitChange()
}
</script>
