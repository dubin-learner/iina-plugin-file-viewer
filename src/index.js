const {
  sidebar,
  event,
  console,
  core,
  file,
  utils
} = iina;
import VIDEO_EXTENSIONS from 'video-extensions';
import Path from "path-browserify"

const FILENAME_BLACKLIST = ['.DS_Store', '.localized'];

async function attachFileMetadata(files) {
  if (!files.length) return;
  try {
    const { status, stdout } = await utils.exec("/usr/bin/stat", [
      "-f", "%m %z", ...files.map(f => f.path)
    ]);
    if (status !== 0) return;
    const lines = stdout.split("\n").filter(l => l.trim() !== "");
    if (lines.length !== files.length) return;
    files.forEach((f, i) => {
      const [mtime, size] = lines[i].trim().split(/\s+/).map(Number);
      if (!Number.isNaN(mtime)) {
        f.modified = mtime * 1000;
      }
      if (!f.isDir && !Number.isNaN(size)) {
        f.size = size;
      }
    });
  } catch (err) {
    console.error(`Error reading file metadata: ${err}`);
  }
}

event.on("iina.window-loaded", () => {
  sidebar.loadFile("dist/ui/sidebar/index.html");

  sidebar.onMessage("get-files", async (data) => {
    const { path, currentPath, tabId } = data;
    try {
      let files = file.list(currentPath).filter((f) => {
        if (FILENAME_BLACKLIST.indexOf(f.filename) !== -1) {
          return false;
        }
        if (f.isDir) {
          return true;
        }
        let extension = Path.extname(f.filename).toLowerCase();
        return extension && VIDEO_EXTENSIONS.indexOf(extension.substring(1)) !== -1;
      });
      for (let file of files) {
        file.path = Path.join(currentPath, file.path);
        file.modified = 0;
        file.size = 0;
      }
      await attachFileMetadata(files);
      if (path !== currentPath) {
        files.unshift({
          filename: "..",
          path: Path.join(currentPath, ".."),
          isDir: true,
          modified: 0,
          size: 0,
        });
      }
      sidebar.postMessage("files-list", { 
        path: currentPath, 
        tabId, 
        files
      });
    } catch (err) {
      console.error(`Error listing files for ${currentPath}: ${err}`);
    }
  });

  sidebar.onMessage("open-file", (data) => {
    core.open(data.path);
    sidebar.hide();
  });

  sidebar.onMessage("choose-folder", () => {
    utils.chooseFile("Choose a folder", {
      chooseDir: true,
      allowedFileTypes: []
    }).then(path => {
      if (path) {
        sidebar.postMessage("selected-folder", path);
      }
    });
  });

  sidebar.onMessage("ask", (data) => {
    utils.ask('test:' + data);
  });
});

event.on("iina.file-loaded", () => {
  sidebar.postMessage("playing-file", core.status.url);
});
