<template>
    <div class="sd-board">
        <aside class="sd-pane sd-list">
            <div class="sd-list-head">
                <span>电影 {{ modelValue.length }}</span>
                <div class="sd-list-actions">
                    <button type="button" class="sd-btn" title="回到顶部" @click="scrollListTop">到顶</button>
                    <button type="button" class="sd-btn" @click="addMovie">添加</button>
                </div>
            </div>
            <div class="sd-form sd-search-wrap">
                <input v-model.trim="keyword" type="text" placeholder="搜索">
            </div>
            <draggable ref="listBodyRef" class="sd-list-body" :list="modelValue" item-key="__uid" handle=".sd-handle" @end="emitChange">
                <template #item="{ element: movie, index }">
                    <div
                        v-show="match(movie)"
                        :class="['sd-item', {active: index === activeIndex}]"
                        @click="activeIndex = index"
                    >
                        <span class="sd-handle">⠿</span>
                        <img v-if="movie.poster" class="sd-thumb" :src="movie.poster" alt="" referrerpolicy="no-referrer">
                        <div class="sd-item-main">
                            <div class="sd-item-title">{{ movie.isNew ? 'NEW ' : '' }}{{ movie.title || '未命名' }}</div>
                            <div class="sd-item-sub">{{ movie.year || '' }}</div>
                        </div>
                    </div>
                </template>
            </draggable>
        </aside>

        <section class="sd-pane sd-detail" v-if="movie">
            <div class="sd-toolbar">
                <label :class="['sd-flag', {on: movie.isNew}]">
                    <input v-model="movie.isNew" type="checkbox" @change="onToggleNew"> NEW
                </label>
                <button type="button" class="sd-btn danger" @click="removeMovie">删除这部</button>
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
                            <input v-model.number="movie.stars" type="number" min="1" max="5" @change="emitChange">
                        </div>
                    </div>
                    <div>
                        <label>推荐语</label>
                        <textarea v-model="movie.note" rows="3" @change="emitChange"/>
                    </div>
                    <div class="sd-form-row">
                        <div>
                            <label>链接</label>
                            <input v-model="movie.link" type="text" @change="emitChange">
                        </div>
                        <div>
                            <label>按钮文字</label>
                            <input v-model="movie.linkText" type="text" @change="emitChange">
                        </div>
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

        <section class="sd-pane sd-detail sd-empty" v-else>点「添加」写入一部电影</section>
    </div>
</template>

<script lang="ts" setup>
import {computed, ref, watch} from 'vue'
import draggable from 'vuedraggable'
import QiniuImageField from '@/view/SiteData/QiniuImageField.vue'
import {createEmptyMovie, MovieEntity} from '@/view/SiteData/siteData.ts'

const props = defineProps<{ modelValue: Array<MovieEntity> }>()
const emit = defineEmits<{ 'update:modelValue': [value: Array<MovieEntity>] }>()

const activeIndex = ref(0)
const keyword = ref('')
const listBodyRef = ref<{ $el?: HTMLElement } | HTMLElement | null>(null)
const movie = computed(() => props.modelValue[activeIndex.value] || null)
const tagsText = computed(() => (movie.value?.tags || []).join('，'))

watch(() => props.modelValue.length, (len) => {
    if (activeIndex.value >= len) activeIndex.value = Math.max(0, len - 1)
})

function emitChange() {
    emit('update:modelValue', props.modelValue)
}

// 左侧列表滚回顶部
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

function removeMovie() {
    if (!movie.value) return
    if (!confirm(`删除「${movie.value.title}」？`)) return
    props.modelValue.splice(activeIndex.value, 1)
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
