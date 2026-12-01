(() => {
  const scriptUrl = document.currentScript.src;
  const localPreview = location.port === "8001" && ["127.0.0.1", "localhost"].includes(location.hostname);
  const workDirectories = ["assets/uploads/"];
  const resumeDirectories = ["assets/cv/"];
  if (localPreview) {
    workDirectories.push("assets/editor-local/work/");
    resumeDirectories.push("assets/editor-local/cv/");
  }
  const categories = new Set(["grafico", "web", "foto", "video"]);

  function text(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function assetPath(value, directories) {
    const path = text(value);
    const directory = directories.find((candidate) => path.startsWith(candidate));
    if (!directory) return "";

    let segments;
    try {
      segments = path.slice(directory.length).split("/").map(decodeURIComponent);
    } catch {
      return "";
    }
    if (segments.some((segment) => !segment || segment === "." || segment === ".." || /[\\/\p{Cc}]/u.test(segment))) {
      return "";
    }
    return directory + segments.map(encodeURIComponent).join("/");
  }

  function externalLink(value) {
    try {
      const url = new URL(text(value));
      return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
    } catch {
      return "";
    }
  }

  function normalizeWork(work) {
    if (!work || !categories.has(work.category)) return null;

    const id = text(work.id);
    const title = text(work.title);
    if (!id || !title) return null;
    const path = text(work.link);
    const demo = /^demos\/[a-z0-9]+(?:-[a-z0-9]+)*\/index\.html$/.test(path);
    const link = demo ? new URL(path, scriptUrl).href : externalLink(path);
    const tiktok = work.category === "video" && link.match(/^https:\/\/(?:www\.)?tiktok\.com\/@[\w.-]+\/video\/([0-9]{1,25})\/?(?:[?#]|$)/i);

    return {
      id,
      category: work.category,
      title,
      description: text(work.description),
      image: assetPath(work.image, workDirectories),
      imageAlt: text(work.imageAlt),
      video: assetPath(work.video, workDirectories),
      link,
      demo,
      tiktokId: tiktok?.[1] ?? "",
      featured: work.featured === true,
      visible: work.visible === true,
    };
  }

  function records(values, fields) {
    if (!Array.isArray(values)) return [];

    return values.map((value) => {
      return Object.fromEntries(fields.map((field) => [field, text(value?.[field])]));
    }).filter((value) => value[fields[0]]);
  }

  function normalizeProfile(value) {
    const name = text(value?.name);
    if (!name) return null;

    return {
      name,
      headline: text(value.headline),
      areas: Array.isArray(value.areas) ? value.areas.map(text).filter(Boolean) : [],
      email: text(value.email),
      phone: text(value.phone),
      location: text(value.location),
      address: text(value.address),
      summary: text(value.summary),
      experience: records(value.experience, ["role", "organization", "period", "description"]),
      education: records(value.education, ["title", "details"]),
      courses: records(value.courses, ["title", "details"]),
      skills: records(value.skills, ["name", "details"]),
    };
  }

  async function readCatalog(filename) {
    try {
      const response = await fetch(new URL(filename, scriptUrl), { cache: "no-store" });
      if (!response.ok) return null;

      const content = await response.json();
      if (typeof content?.showDemos !== "boolean" || !Array.isArray(content.works)) return null;
      return content;
    } catch {
      return null;
    }
  }

  async function readContent() {
    const draft = localPreview ? await readCatalog("content.local.json") : null;
    const content = draft ?? await readCatalog("content.json");
    if (!content) return null;

    return {
      showDemos: content.showDemos,
      works: content.works.map(normalizeWork).filter(Boolean),
      profile: normalizeProfile(content.profile),
      resumes: {
        diseno: assetPath(content.resumes?.diseno, resumeDirectories),
        docencia: assetPath(content.resumes?.docencia, resumeDirectories),
      },
    };
  }

  let activeRequest;
  function refreshPortfolioContent() {
    if (!activeRequest) {
      activeRequest = readContent().finally(() => { activeRequest = null; });
    }
    return activeRequest;
  }

  window.refreshPortfolioContent = refreshPortfolioContent;
  window.portfolioContent = refreshPortfolioContent();
})();
