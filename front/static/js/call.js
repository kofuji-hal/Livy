// 通話画面
const call_button = document.querySelector(".call_button");
const chat_window = document.querySelector(".chat_window");
const call_minimize = document.querySelector("#call_minimize");
const call_expand = document.querySelector("#call_expand");
const call_camera = document.querySelector("#call_camera");
const call_mic = document.querySelector("#call_mic");
const call_screen = document.querySelector("#call_screen");
const call_end = document.querySelector("#call_end");
const mini_mic = document.querySelector("#mini_mic");
const mini_end = document.querySelector("#mini_end");
const call_user_name = document.querySelector("#call_user_name");
const mini_call_name = document.querySelector("#mini_call_name");


// 通話状態
let call_active = false;
let camera_on = false;
let mic_on = true;
let calling_user = "";


// 通話画面を開く
call_button.addEventListener("click", function () {

    if (call_active) {
        chat_window.classList.remove("call_minimized");
        chat_window.classList.add("call_active");
        return;
    }

    // 通話相手を取得
    calling_user = document.querySelector(".header_name").textContent.trim();

    call_user_name.textContent = calling_user;
    mini_call_name.textContent = calling_user + "さんと通話中";

    call_active = true;

    chat_window.classList.remove("call_minimized");
    chat_window.classList.add("call_active");

});


// 通話画面を縮小
call_minimize.addEventListener("click", function () {

    chat_window.classList.remove("call_active");
    chat_window.classList.add("call_minimized");

});


// 通話画面を展開
call_expand.addEventListener("click", function () {

    chat_window.classList.remove("call_minimized");
    chat_window.classList.add("call_active");

});


// カメラ切り替え
call_camera.addEventListener("click", function () {

    camera_on = !camera_on;

    if (camera_on) {
        call_camera.innerHTML = '<i class="fa-solid fa-video"></i>';
    } else {
        call_camera.innerHTML = '<i class="fa-solid fa-video-slash"></i>';
    }

});


// マイク表示更新
function update_mic() {

    if (mic_on) {
        call_mic.innerHTML = '<i class="fa-solid fa-microphone"></i>';
        mini_mic.innerHTML = '<i class="fa-solid fa-microphone"></i>';
    } else {
        call_mic.innerHTML = '<i class="fa-solid fa-microphone-slash"></i>';
        mini_mic.innerHTML = '<i class="fa-solid fa-microphone-slash"></i>';
    }

}


// マイク切り替え
function toggle_mic() {

    mic_on = !mic_on;
    update_mic();

}

call_mic.addEventListener("click", toggle_mic);
mini_mic.addEventListener("click", toggle_mic);


// 画面共有
call_screen.addEventListener("click", function () {

    // 既存の画面共有ボタンを利用
    const screen_button = document.querySelector(".screen_button");

    if (screen_button) {
        screen_button.click();
    }

});


// 通話終了
function end_call() {

    call_active = false;
    camera_on = false;
    mic_on = true;
    calling_user = "";

    chat_window.classList.remove("call_active");
    chat_window.classList.remove("call_minimized");

    // カメラアイコンを戻す
    call_camera.innerHTML = '<i class="fa-solid fa-video-slash"></i>';

    // マイクアイコンを戻す
    update_mic();

}

call_end.addEventListener("click", end_call);
mini_end.addEventListener("click", end_call);