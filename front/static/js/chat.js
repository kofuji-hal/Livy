// チャットデータ
const chatData = {
    user1: {
        name: "相手A",
        image: "../static/images/default_user.png",
        messages: [
            {
                sender: "you",
                text: "こんにちは",
                status: "10:20"
            },
            {
                sender: "me",
                text: "よろしくお願いします",
                status: "既読 10:21"
            }
        ]
    },
    user2: {
        name: "相手B",
        image: "../static/images/default_user.png",
        messages: [
            {
                sender: "you",
                text: "資料を確認しました",
                status: "11:30"
            },
            {
                sender: "me",
                text: "ありがとうございます",
                status: "既読 11:32"
            }
        ]
    },
    user3: {
        name: "相手C",
        image: "../static/images/default_user.png",
        messages: [
            {
                sender: "you",
                text: "納品日はいつ頃になりますか？",
                status: "13:10"
            },
            {
                sender: "me",
                text: "明日までに納品します",
                status: "既読 13:15"
            }
        ]
    }
};


// 現在選択している相手
let currentUser = "user1";


// チャット要素
const chatItems = document.querySelectorAll(".chat_item");
const headerName = document.querySelector(".header_name");
const headerAvatar = document.querySelector(".header_avatar");
const messageList = document.querySelector("#message_list");
const messageInput = document.querySelector("#message_input");
const sendMessageButton = document.querySelector("#send_message");
const room = document.querySelector(".room");


// 添付ファイル要素
const chatFile = document.querySelector("#chat_file");
const chatImage = document.querySelector("#chat_image");
const attachmentPreview = document.querySelector("#attachment_preview");
const attachmentImage = document.querySelector("#attachment_image");
const attachmentName = document.querySelector("#attachment_name");
const attachmentRemove = document.querySelector("#attachment_remove");


let selectedFile = null;
let selectedType = null;


// 時刻取得
function getCurrentTime() {
    const now = new Date();
    const hour = String(now.getHours()).padStart(2, "0");
    const minute = String(now.getMinutes()).padStart(2, "0");
    return hour + ":" + minute;
}


// メッセージ履歴表示
function showMessages() {
    const userData = chatData[currentUser];

    // ヘッダー変更
    headerName.textContent = userData.name;
    headerAvatar.src = userData.image;

    // メッセージを空にする
    messageList.innerHTML = "";

    // メッセージ作成
    userData.messages.forEach(function (messageData) {
        const messageItem = document.createElement("li");
        const messageContent = document.createElement("div");
        const messageStatus = document.createElement("span");

        // 自分・相手の判定
        if (messageData.sender === "me") {
            messageItem.classList.add("chat_me");
        } else {
            messageItem.classList.add("chat_you");
        }

        messageContent.classList.add("message_content");

        // メッセージ本文
        if (messageData.text) {
            const messageText = document.createElement("p");
            messageText.classList.add("mes");
            messageText.textContent = messageData.text;
            messageContent.appendChild(messageText);
        }

        // 添付画像
        if (messageData.fileType === "image") {
            const messageImage = document.createElement("img");
            messageImage.classList.add("message_image");
            messageImage.src = messageData.fileUrl;
            messageImage.alt = messageData.fileName;
            messageContent.appendChild(messageImage);
        }

        // 添付ファイル
        if (messageData.fileType === "file") {
            const messageFile = document.createElement("div");
            const fileMark = document.createElement("span");
            const fileName = document.createElement("span");

            messageFile.classList.add("message_file");
            fileMark.classList.add("file_mark");
            fileMark.textContent = "📎";
            fileName.textContent = messageData.fileName;

            messageFile.appendChild(fileMark);
            messageFile.appendChild(fileName);
            messageContent.appendChild(messageFile);
        }

        // 時刻・既読
        messageStatus.classList.add("status");
        messageStatus.textContent = messageData.status;

        // メッセージ表示
        messageItem.appendChild(messageContent);
        messageItem.appendChild(messageStatus);
        messageList.appendChild(messageItem);
    });

    // 一番下まで移動
    room.scrollTop = room.scrollHeight;
}


// チャット相手切り替え
chatItems.forEach(function (item) {
    item.addEventListener("click", function () {
        // 選択中の色を解除
        chatItems.forEach(function (chatItem) {
            chatItem.classList.remove("active");
        });

        // クリックした相手を選択
        item.classList.add("active");
        currentUser = item.dataset.user;

        // 添付を戻す
        clearAttachment();

        // メッセージ履歴を表示
        showMessages();
    });
});


// ファイル選択
chatFile.addEventListener("change", function () {
    if (chatFile.files.length === 0) {
        return;
    }

    selectedFile = chatFile.files[0];
    selectedType = "file";

    // ファイル名を表示
    attachmentName.textContent = selectedFile.name;

    // 画像を非表示
    attachmentImage.src = "";
    attachmentImage.style.display = "none";

    // 添付確認を表示
    attachmentPreview.style.display = "flex";
});


// 画像選択
chatImage.addEventListener("change", function () {
    if (chatImage.files.length === 0) {
        return;
    }

    selectedFile = chatImage.files[0];
    selectedType = "image";

    // ファイル名を表示
    attachmentName.textContent = selectedFile.name;

    // 画像を表示
    attachmentImage.src = URL.createObjectURL(selectedFile);
    attachmentImage.style.display = "block";

    // 添付確認を表示
    attachmentPreview.style.display = "flex";
});


// 添付削除
attachmentRemove.addEventListener("click", function () {
    clearAttachment();
});


// 添付情報を戻す
function clearAttachment() {
    selectedFile = null;
    selectedType = null;
    chatFile.value = "";
    chatImage.value = "";
    attachmentImage.src = "";
    attachmentImage.style.display = "none";
    attachmentName.textContent = "";
    attachmentPreview.style.display = "none";
}


// メッセージ追加
function addMessage() {
    const messageText = messageInput.value.trim();

    // 未入力・添付なしチェック
    if (messageText === "" && selectedFile === null) {
        return;
    }

    // メッセージ情報
    const newMessage = {
        sender: "me",
        text: messageText,
        status: "送信済み " + getCurrentTime(),
        fileName: null,
        fileType: null,
        fileUrl: null
    };

    // 添付ファイルがある場合
    if (selectedFile !== null) {
        newMessage.fileName = selectedFile.name;
        newMessage.fileType = selectedType;
        newMessage.fileUrl = URL.createObjectURL(selectedFile);
    }

    // 選択中の相手の履歴に追加
    chatData[currentUser].messages.push(newMessage);

    // 入力欄を空にする
    messageInput.value = "";

    // 添付を戻す
    clearAttachment();

    // メッセージを再表示
    showMessages();
}


// 送信ボタン
sendMessageButton.addEventListener("click", function () {
    addMessage();
});


// Enterキーで送信
messageInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        event.preventDefault();
        addMessage();
    }
});


// 初期表示
showMessages();


// 戻るボタン
const backButton = document.querySelector(".back_button");

backButton.addEventListener("click", function () {
    window.location.href = "./myPage.html";
});


// 納品モーダル
const deliveryButton = document.querySelector("#delivery_button");
const deliveryModal = document.querySelector("#delivery_modal");
const deliveryCancel = document.querySelector("#delivery_cancel");
const deliverySubmit = document.querySelector("#delivery_submit");
const deliveryFile = document.querySelector("#delivery_file");
const deliveryFileName = document.querySelector("#delivery_file_name");
const deliveryComment = document.querySelector("#delivery_comment");
const deliveryError = document.querySelector("#delivery_error");


// 納品モーダルを開く
deliveryButton.addEventListener("click", function () {
    deliveryModal.style.display = "flex";
});


// 納品モーダルを閉じる
deliveryCancel.addEventListener("click", function () {
    deliveryModal.style.display = "none";
    deliveryError.textContent = "";
});


// 納品ファイル名表示
deliveryFile.addEventListener("change", function () {
    if (deliveryFile.files.length > 0) {
        deliveryFileName.textContent = deliveryFile.files[0].name;
    } else {
        deliveryFileName.textContent = "ファイルが選択されていません";
    }
});


// トースト通知
const toast = document.getElementById("toast");
let toastTimer;

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(function () {
        toast.classList.remove("show");
    }, 3000);
}


// 納品
deliverySubmit.addEventListener("click", function () {
    // ファイル未選択チェック
    if (deliveryFile.files.length === 0) {
        deliveryError.textContent = "納品するファイルを選択してください";
        return;
    }

    deliveryError.textContent = "";

    // 納品完了
    const comment = deliveryComment.value.trim();
    const message = chatData[currentUser].name + "さんへ成果物を納品しました";

    showToast(comment ? message + "\nコメント: " + comment : message);

    // 入力内容を戻す
    deliveryFile.value = "";
    deliveryComment.value = "";
    deliveryFileName.textContent = "ファイルが選択されていません";

    // モーダルを閉じる
    deliveryModal.style.display = "none";
});


// 画面共有
const screenButton = document.querySelector(".screen_button");
const callScreenButton = document.querySelector("#call_screen");
const screenModal = document.querySelector("#screen_modal");
const screenCancel = document.querySelector("#screen_cancel");
const screenStart = document.querySelector("#screen_start");
const screenPreview = document.querySelector("#screen_preview");
const previewHeader = document.querySelector(".preview_header");
const screenVideo = document.querySelector("#screen_video");
const screenStop = document.querySelector("#screen_stop");


let screenStream = null;
let screenStarting = false;


// 画面共有ボタンの状態変更
function updateScreenButtons(disabled) {
    screenButton.disabled = disabled;
    callScreenButton.disabled = disabled;
}


// 画面共有モーダルを開く
screenButton.addEventListener("click", function () {
    if (screenStarting || screenStream !== null) {
        return;
    }

    screenModal.style.display = "flex";
});


// 画面共有モーダルを閉じる
screenCancel.addEventListener("click", function () {
    screenModal.style.display = "none";
});


// 画面共有開始
screenStart.addEventListener("click", async function () {

    // 二重起動防止
    if (screenStarting || screenStream !== null) {
        return;
    }

    screenStarting = true;
    screenStart.disabled = true;
    updateScreenButtons(true);

    try {
        screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: false
        });

        // 共有画面を表示
        screenVideo.srcObject = screenStream;
        screenPreview.style.display = "block";
        screenModal.style.display = "none";

        // ブラウザ側から共有を終了した場合
        const videoTrack = screenStream.getVideoTracks()[0];

        videoTrack.addEventListener("ended", function () {
            stopScreenShare();
        });

    } catch (error) {
        console.log("画面共有がキャンセルされました");

        // キャンセルした場合はボタンを戻す
        updateScreenButtons(false);

    } finally {
        screenStarting = false;
        screenStart.disabled = false;
    }

});


// 画面共有終了
function stopScreenShare() {
    if (screenStream) {
        screenStream.getTracks().forEach(function (track) {
            track.stop();
        });
    }

    screenVideo.srcObject = null;
    screenPreview.style.display = "none";
    screenStream = null;

    // 画面共有ボタンを再び有効化
    updateScreenButtons(false);
}


// 共有終了ボタン
screenStop.addEventListener("click", function () {
    stopScreenShare();
});


// 画面共有モーダルの外側で閉じる
screenModal.addEventListener("click", function (event) {
    if (event.target === screenModal) {
        screenModal.style.display = "none";
    }
});


// 画面共有プレビュー移動
let isDragging = false;
let offsetX = 0;
let offsetY = 0;


// ドラッグ開始
previewHeader.addEventListener("mousedown", function (event) {
    // 共有終了ボタンを押した場合は移動しない
    if (event.target === screenStop) {
        return;
    }

    isDragging = true;

    const rect = screenPreview.getBoundingClientRect();

    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;

    // 現在位置をleft・topに変更
    screenPreview.style.left = rect.left + "px";
    screenPreview.style.top = rect.top + "px";

    // 右下固定を解除
    screenPreview.style.right = "auto";
    screenPreview.style.bottom = "auto";
});


// ドラッグ中
document.addEventListener("mousemove", function (event) {
    if (isDragging === false) {
        return;
    }

    let left = event.clientX - offsetX;
    let top = event.clientY - offsetY;

    // 画面外に出ないようにする
    const maxLeft = window.innerWidth - screenPreview.offsetWidth;
    const maxTop = window.innerHeight - screenPreview.offsetHeight;

    left = Math.max(0, Math.min(left, maxLeft));
    top = Math.max(0, Math.min(top, maxTop));

    screenPreview.style.left = left + "px";
    screenPreview.style.top = top + "px";
});


// ドラッグ終了
document.addEventListener("mouseup", function () {
    isDragging = false;
});