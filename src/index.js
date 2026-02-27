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

event.on("iina.window-loaded", () => {
  sidebar.loadFile("dist/ui/sidebar/index.html");

  sidebar.onMessage("get-files", (data) => {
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
      files.sort((a, b) => {
        if (a.isDir && !b.isDir) {
          return -1;
        } else if (!a.isDir && b.isDir) {
          return 1;
        } else {
          return a.filename.localeCompare(b.filename, undefined, { numeric: true, sensitivity: 'base' });
        }
      });
      for (let file of files) {
        file.path = Path.join(currentPath, file.path);
      }
      if (path !== currentPath) {
        files.unshift({
          filename: "..",
          path: Path.join(currentPath, ".."),
          isDir: true,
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
