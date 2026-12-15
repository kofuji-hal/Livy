// 取引履歴タブ
const historyTabs = document.querySelectorAll(".history_tab");
const historyContents = document.querySelectorAll(".history_content");


// 取引履歴切り替え
historyTabs.forEach(function (tab) {
 tab.addEventListener("click", function () {

  // 選択中のタブを解除
  historyTabs.forEach(function (historyTab) {
   historyTab.classList.remove("active");
  });

  // 取引一覧を非表示
  historyContents.forEach(function (content) {
   content.classList.remove("active");
  });

  // 選択したタブを表示
  const tabName = tab.dataset.tab;
  const selectedContent = document.getElementById(tabName);

  if (selectedContent === null) {
   return;
  }

  tab.classList.add("active");
  selectedContent.classList.add("active");

 });
});


// 取引詳細モーダル
const historyModal = document.querySelector("#history_modal");
const historyClose = document.querySelector("#history_close");
const historyDetailButtons = document.querySelectorAll(".history_detail_button");


// 取引詳細
const detailTitle = document.querySelector("#detail_title");
const detailUser = document.querySelector("#detail_user");
const detailPrice = document.querySelector("#detail_price");
const detailDate = document.querySelector("#detail_date");
const detailStatus = document.querySelector("#detail_status");


// 取引情報取得
function getHistoryData(card) {

 const information = card.querySelectorAll(".history_information strong");

 return {
  title: card.querySelector(".history_title").textContent.trim(),
  user: information[0].textContent.trim(),
  price: information[1].textContent.trim(),
  date: information[2].textContent.trim(),
  status: card.querySelector(".history_status").textContent.trim()
 };

}


// 取引詳細を開く
historyDetailButtons.forEach(function (button) {
 button.addEventListener("click", function () {

  const card = button.closest(".history_card");

  if (card === null) {
   return;
  }

  const historyData = getHistoryData(card);

  // 取引情報を表示
  detailTitle.textContent = historyData.title;
  detailUser.textContent = historyData.user;
  detailPrice.textContent = historyData.price;
  detailDate.textContent = historyData.date;
  detailStatus.textContent = historyData.status;

  // モーダルを開く
  historyModal.style.display = "flex";

 });
});


// 取引詳細を閉じる
function closeHistoryModal() {
 historyModal.style.display = "none";
}


// 閉じるボタン
historyClose.addEventListener("click", function () {
 closeHistoryModal();
});


// 取引詳細モーダルの外側で閉じる
historyModal.addEventListener("click", function (event) {
 if (event.target === historyModal) {
  closeHistoryModal();
 }
});


// 評価モーダル
const reviewModal = document.querySelector("#review_modal");
const reviewButtons = document.querySelectorAll(".review_button");
const reviewStars = document.querySelectorAll(".review_star");
const reviewRatingText = document.querySelector("#review_rating_text");
const reviewComment = document.querySelector("#review_comment");
const reviewError = document.querySelector("#review_error");
const reviewCancel = document.querySelector("#review_cancel");
const reviewSubmit = document.querySelector("#review_submit");


// 評価状態
let selectedRating = 0;
let selectedReviewButton = null;
let submittingReview = false;


// 評価入力をリセット
function resetReview() {

 selectedRating = 0;

 // コメントを空にする
 reviewComment.value = "";

 // エラーを消す
 reviewError.textContent = "";

 // 評価表示を戻す
 reviewRatingText.textContent = "星を選択してください";

 // 星の選択を解除
 reviewStars.forEach(function (star) {
  star.classList.remove("active");
 });

}


// 評価画面を開く
reviewButtons.forEach(function (button) {
 button.addEventListener("click", function () {

  // 評価済み・送信中の場合は開かない
  if (button.disabled || submittingReview) {
   return;
  }

  selectedReviewButton = button;

  // 入力内容を戻す
  resetReview();

  // モーダルを開く
  reviewModal.style.display = "flex";

 });
});


// 星評価
reviewStars.forEach(function (star) {
 star.addEventListener("click", function () {

  if (submittingReview) {
   return;
  }

  selectedRating = Number(star.dataset.rating);

  // 1〜5以外は受け付けない
  if (selectedRating < 1 || selectedRating > 5) {
   selectedRating = 0;
   return;
  }

  // 選択した数まで星を表示
  reviewStars.forEach(function (reviewStar) {

   const rating = Number(reviewStar.dataset.rating);

   if (rating <= selectedRating) {
    reviewStar.classList.add("active");
   } else {
    reviewStar.classList.remove("active");
   }

  });

  reviewRatingText.textContent = selectedRating + " / 5";

  // エラーを消す
  reviewError.textContent = "";

 });
});


// 評価画面を閉じる
function closeReviewModal() {

 if (submittingReview) {
  return;
 }

 reviewModal.style.display = "none";
 selectedReviewButton = null;

 // 入力内容を戻す
 resetReview();

}


// キャンセルボタン
reviewCancel.addEventListener("click", function () {
 closeReviewModal();
});


// 評価モーダルの外側で閉じる
reviewModal.addEventListener("click", function (event) {
 if (event.target === reviewModal) {
  closeReviewModal();
 }
});


// トースト通知
const toast = document.querySelector("#toast");
let toastTimer;


// トースト表示
function showToast(message) {

 toast.textContent = message;
 toast.classList.add("show");

 clearTimeout(toastTimer);

 toastTimer = setTimeout(function () {
  toast.classList.remove("show");
 }, 3000);

}


// 評価送信
reviewSubmit.addEventListener("click", function () {

 // 二重送信防止
 if (submittingReview) {
  return;
 }

 // 星未選択チェック
 if (selectedRating === 0) {
  reviewError.textContent = "評価を選択してください";
  return;
 }

 // 評価対象チェック
 if (selectedReviewButton === null) {
  return;
 }

 const card = selectedReviewButton.closest(".history_card");

 if (card === null) {
  return;
 }

 // 送信中に変更
 submittingReview = true;
 reviewSubmit.disabled = true;

 // 評価情報
 const comment = reviewComment.value.trim();
 const historyData = getHistoryData(card);

 // バックエンド連携用の評価データ
 const reviewData = {
  transactionId: card.dataset.transactionId || null,
  title: historyData.title,
  user: historyData.user,
  rating: selectedRating,
  comment: comment
 };

 // バックエンド連携時はここでreviewDataを送信する
 // 現在はフロントエンド内で評価処理を行う

 // 評価情報を画面内で保持
 card.dataset.rating = String(reviewData.rating);
 card.dataset.reviewComment = reviewData.comment;

 // 評価済みに変更
 selectedReviewButton.textContent = "評価済み";
 selectedReviewButton.disabled = true;

 // 送信状態を戻す
 submittingReview = false;
 reviewSubmit.disabled = false;

 // モーダルを閉じる
 closeReviewModal();

 // 完了通知
 showToast("評価を送信しました");

});


// Escapeキーでモーダルを閉じる
document.addEventListener("keydown", function (event) {

 if (event.key !== "Escape") {
  return;
 }

 // 取引詳細モーダル
 if (historyModal.style.display === "flex") {
  closeHistoryModal();
 }

 // 評価モーダル
 if (reviewModal.style.display === "flex") {
  closeReviewModal();
 }

});