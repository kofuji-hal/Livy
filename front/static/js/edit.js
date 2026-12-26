document.addEventListener("DOMContentLoaded", function () {

  /* 編集破棄確認モーダル */
  const backButton = document.querySelector(".backBtn");
  const editMask = document.querySelector('.mask[data-modal-name="editModal"]');
  const editModal = document.querySelector('.modal[data-modal-name="editModal"]');
  const editYesButton = document.getElementById("editYesBtn");
  const editNoButton = document.getElementById("editNoBtn");

  /* モーダルを開く */
  function openEditModal() {
    if (!editMask || !editModal) return;

    editMask.classList.add("appear");
    editModal.classList.add("appear");
  }

  /* モーダルを閉じる */
  function closeEditModal() {
    if (!editMask || !editModal) return;

    editMask.classList.remove("appear");
    editModal.classList.remove("appear");
  }

  /* 戻るボタンを押したとき */
  if (backButton) {
    backButton.addEventListener("click", function (event) {
      event.preventDefault();
      openEditModal();
    });
  }

  /* はいを押したとき */
  if (editYesButton) {
    editYesButton.addEventListener("click", function () {
      window.location.href = "myPage.html";
    });
  }

  /* いいえを押したとき */
  if (editNoButton) {
    editNoButton.addEventListener("click", function () {
      closeEditModal();
    });
  }

  /* 背景を押したとき */
  if (editMask) {
    editMask.addEventListener("click", function () {
      closeEditModal();
    });
  }

  /* Escapeキーを押したとき */
  document.addEventListener("keydown", function (event) {
    if (
      event.key === "Escape" &&
      editModal &&
      editModal.classList.contains("appear")
    ) {
      closeEditModal();
    }
  });

});