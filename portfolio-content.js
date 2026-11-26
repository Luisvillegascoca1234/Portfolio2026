(() => {
  const contentUrl = new URL("content.json", document.currentScript.src);
  const categories = new Set(["grafico", "web", "foto", "video"]);

  function text(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function assetPath(value, directory) {
    const path = text(value);
    if (!path.startsWith(directory)) return "";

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

    return {
      id,
      category: work.category,
      title,
      description: text(work.description),
      image: assetPath(work.image, "assets/uploads/"),
      imageAlt: text(work.imageAlt),
      video: assetPath(work.video, "assets/uploads/"),
      link: externalLink(work.link),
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

  async function readContent() {
    try {
      const response = await fetch(contentUrl, { cache: "no-store" });
      if (!response.ok) return null;

      const content = await response.json();
      if (typeof content?.showDemos !== "boolean" || !Array.isArray(content.works)) return null;

      return {
        showDemos: content.showDemos,
        works: content.works.map(normalizeWork).filter(Boolean),
        profile: normalizeProfile(content.profile),
        resumes: {
          diseno: assetPath(content.resumes?.diseno, "assets/cv/"),
          docencia: assetPath(content.resumes?.docencia, "assets/cv/"),
        },
      };
    } catch {
      return null;
    }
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
