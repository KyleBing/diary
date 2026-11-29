<template>
    <Teleport to="body">
        <transition enter-active-class="animated-fast fadeIn" leave-active-class="animated-fast fadeOut">
            <div class="sp-dialog-mask" v-if="show" @mousedown.self="emit('close')">
                <form class="sp-dialog" @submit.prevent="submit" @keydown.esc="emit('close')">
                    <div class="sp-dialog-header">
                        <div class="title">剧本信息</div>
                        <div class="close-btn" title="关闭" @click="emit('close')">
                            <img :src="SVG_ICONS.tab_icons.close" alt="关闭">
                        </div>
                    </div>
                    <div class="sp-dialog-body">
                        <div class="sp-field full">
                            <label for="sp-title">剧名<span class="required">*</span></label>
                            <input v-model="local.title" id="sp-title" ref="refTitleInput" type="text" maxlength="200">
                        </div>
                        <div class="sp-field">
                            <label for="sp-author">编剧</label>
                            <input v-model="local.author" id="sp-author" type="text" maxlength="200">
                        </div>
                        <div class="sp-field">
                            <label for="sp-genre">类型</label>
                            <input v-model="local.genre" id="sp-genre" type="text" maxlength="100" list="sp-genre-options" placeholder="如：悬疑、短剧">
                            <datalist id="sp-genre-options">
                                <option v-for="item in SCREENPLAY_GENRE_LIST" :key="item" :value="item"/>
                            </datalist>
                        </div>
                        <div class="sp-field full">
                            <label>状态</label>
                            <div class="sp-status-picker">
                                <div v-for="item in SCREENPLAY_STATUS_LIST" :key="item"
                                     :class="['sp-status-option', `status-${item}`, {active: local.status === item}]"
                                     @click="local.status = item">{{ item }}</div>
                            </div>
                        </div>
                        <div class="sp-field full">
                            <label for="sp-logline">一句话梗概</label>
                            <input v-model="local.logline" id="sp-logline" type="text" maxlength="500"
                                   placeholder="谁，想要什么，遇到了什么阻碍">
                        </div>
                        <div class="sp-field full">
                            <label for="sp-synopsis">故事简介</label>
                            <textarea v-model="local.synopsis" id="sp-synopsis" rows="6" maxlength="20000"
                                      placeholder="会作为梗概页出现在预览和打印中"></textarea>
                        </div>
                        <div class="sp-field full">
                            <label for="sp-contact">联系方式</label>
                            <input v-model="local.contact" id="sp-contact" type="text" maxlength="500"
                                   placeholder="显示在标题页左下角">
                        </div>
                    </div>
                    <div class="sp-dialog-footer">
                        <button class="sp-btn" type="button" @click="emit('close')">取消</button>
                        <button class="sp-btn primary" type="submit">确定</button>
                    </div>
                </form>
            </div>
        </transition>
    </Teleport>
</template>

<script lang="ts" setup>
import {nextTick, ref, watch} from "vue";
import SVG_ICONS from "@/assets/icons/SVG_ICONS.ts";
import {popMessage} from "@/utility.ts";
import {
    SCREENPLAY_GENRE_LIST,
    SCREENPLAY_STATUS_LIST,
    ScreenplayInfo,
} from "@/view/Screenplay/Screenplay.ts";

const props = defineProps<{
    show: boolean
    info: ScreenplayInfo
}>()

const emit = defineEmits<{
    close: []
    submit: [info: ScreenplayInfo]
}>()

const local = ref<ScreenplayInfo>({...props.info})
const refTitleInput = ref<HTMLInputElement>()

// 每次打开时复制一份，取消时不影响原数据
watch(() => props.show, show => {
    if (show) {
        local.value = {...props.info}
        nextTick(() => {
            refTitleInput.value?.focus()
            refTitleInput.value?.select()
        })
    }
})

function submit() {
    if (!local.value.title.trim()) {
        popMessage('warning', '剧名不能为空')
        return
    }
    emit('submit', {...local.value, title: local.value.title.trim()})
}
</script>
