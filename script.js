
const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const clearButton = document.getElementById("clearButton");
const resultsGrid = document.getElementById("resultsGrid");
const statusMessage = document.getElementById("statusMessage");
const resultsTitle = document.getElementById("resultsTitle");
const resultsSubtitle = document.getElementById("resultsSubtitle");
const resultCount = document.getElementById("resultCount");
const loadMoreButton = document.getElementById("loadMoreButton");
const categoryButtons = document.querySelectorAll(".category-chip");

let currentQuery = "";
let nextOffset = null;
let totalImages = 0;
let isLoading = false;
let requestNumber = 0;

function updateStatus(message, show = true) {
  statusMessage.textContent = message;
  statusMessage.hidden = !show;
}

function updateCount() {
  resultCount.textContent = `${totalImages} images`;
}

function cleanHTML(value = "") {
  const element = document.createElement("div");
  element.innerHTML = value;
  return element.textContent.trim();
}

function createImageCard(image) {
  const card = document.createElement("article");
  card.className = "image-card";

  const img = document.createElement("img");
  img.src = image.thumbnail;
  img.alt = image.title;
  img.loading = "lazy";

  const info = document.createElement("div");
  info.className = "image-info";

  const title = document.createElement("h3");
  title.textContent = image.title;

  const sourceLink = document.createElement("a");
  sourceLink.href = image.source;
  sourceLink.target = "_blank";
  sourceLink.rel = "noopener noreferrer";
  sourceLink.textContent = "View original source ↗";

  img.addEventListener("error", () => {
    card.remove();
    totalImages = Math.max(0, totalImages - 1);
    updateCount();
  });

  info.append(title, sourceLink);
  card.append(img, info);

  return card;
}

async function searchImages(query, append = false) {
  if (isLoading) return;

  if (!query.trim()) {
    updateStatus("Please enter a topic to search.");
    return;
  }

  if (!append) {
    currentQuery = query.trim();
    nextOffset = null;
    totalImages = 0;
    resultsGrid.replaceChildren();
    resultsTitle.textContent = `Results for "${currentQuery}"`;
    resultsSubtitle.textContent = "Discover images from Wikimedia Commons.";
    updateCount();
  }

  const thisRequest = ++requestNumber;
  isLoading = true;
  loadMoreButton.disabled = true;
  loadMoreButton.textContent = "Loading...";

  updateStatus("Finding beautiful images for you...", true);

  try {
    const params = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: `${currentQuery} filemime:image`,
      gsrnamespace: "6",
      gsrlimit: "24",
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiurlwidth: "640",
      format: "json",
      formatversion: "2",
      origin: "*"
    });

    if (append && nextOffset !== null) {
      params.set("gsroffset", String(nextOffset));
    }

    const response = await fetch(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`
    );

    if (!response.ok) {
      throw new Error("The image service is not responding.");
    }

    const data = await response.json();

    if (thisRequest !== requestNumber) return;

    const pages = data.query?.pages || [];

    const images = pages
      .filter(page => page.imageinfo?.[0]?.thumburl)
      .map(page => {
        const info = page.imageinfo[0];
        const description = cleanHTML(
          info.extmetadata?.ImageDescription?.value || ""
        );

        return {
          title: description || page.title.replace("File:", ""),
          thumbnail: info.thumburl,
          source: info.descriptionurl || info.url
        };
      });

    nextOffset = data.continue?.gsroffset ?? null;

    images.forEach(image => {
      resultsGrid.appendChild(createImageCard(image));
      totalImages++;
    });

    updateCount();

    if (totalImages === 0) {
      updateStatus("No images found. Try another search term.");
    } else {
      updateStatus("", false);
    }

    loadMoreButton.hidden = nextOffset === null || images.length === 0;

  } catch (error) {
    if (thisRequest !== requestNumber) return;

    updateStatus(
      "Something went wrong while loading images. Please check your internet connection and try again."
    );

    console.error(error);
  } finally {
    if (thisRequest === requestNumber) {
      isLoading = false;
      loadMoreButton.disabled = false;
      loadMoreButton.textContent = "Load more images";
    }
  }
}

searchForm.addEventListener("submit", event => {
  event.preventDefault();

  const query = searchInput.value.trim();

  if (query) {
    categoryButtons.forEach(button => button.classList.remove("active"));
    searchImages(query);
  }
});

categoryButtons.forEach(button => {
  button.addEventListener("click", () => {
    const query = button.dataset.query;

    searchInput.value = query;

    categoryButtons.forEach(item => item.classList.remove("active"));
    button.classList.add("active");

    searchImages(query);
  });
});

clearButton.addEventListener("click", () => {
  requestNumber++;
  currentQuery = "";
  nextOffset = null;
  totalImages = 0;

  searchInput.value = "";
  resultsGrid.replaceChildren();

  categoryButtons.forEach(button => button.classList.remove("active"));

  resultsTitle.textContent = "Explore the world";
  resultsSubtitle.textContent = "Your next discovery starts here.";

  updateCount();
  updateStatus("Enter a topic or select a category to begin.");
  loadMoreButton.hidden = true;
  isLoading = false;
});

loadMoreButton.addEventListener("click", () => {
  if (currentQuery && nextOffset !== null) {
    searchImages(currentQuery, true);
  }
});
