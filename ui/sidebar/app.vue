<template>
  <div class="app-container">
    <!-- Header: + Button and Tabs -->
    <div class="header">
      <button class="add-btn" @click="showAddDialog = true">
        <span class="icon">+</span>
      </button>
      <div class="tabs-wrapper" ref="tabsWrapper">
        <div
          v-for="(tab, index) in tabs"
          :key="tab.id"
          :class="['tab-item', { active: activeTabId === tab.id }]"
          @click="tabClick(tab)"
        >
          <span class="tab-name">{{ tab.name }}</span>
          <span class="close-btn" @click.stop="removeTab(index)">×</span>
        </div>
      </div>
    </div>

    <!-- Content: File List -->
    <div class="content">
      <div v-if="activeTab" class="file-list">
        <div
          v-for="item in activeTab.files"
          :key="item.path"
          class="file-item"
          :class="{'active': item.path === activePlayFilePath}"
          @click="handleItemClick(item)"
        >
          <span class="file-icon">{{ item.isDir ? '🗂️' : '📹' }}</span>
          <span class="file-name">{{ item.filename }}</span>
        </div>
      </div>
      <div v-else class="empty-state">
        <p>Click + to add a folder</p>
      </div>
    </div>

    <!-- Add Folder Dialog -->
    <div v-if="showAddDialog" class="modal-overlay">
      <div class="modal-content">
        <h3>Add Folder</h3>
        <div class="form-group">
          <label>Path</label>
          <div class="path-select-group">
            <input v-model="newFolderPath" readonly placeholder="Click select to choose folder" />
            <button @click="chooseFolder">Select</button>
          </div>
        </div>
        <div class="form-group">
          <label>Name</label>
          <input v-model="newFolderName" placeholder="Enter folder alias" />
          <span v-if="isDuplicateName" class="error-msg">Name already exists</span>
        </div>
        <div class="modal-actions">
          <button @click="showAddDialog = false">Cancel</button>
          <button class="primary" @click="addTab" :disabled="!newFolderName || !newFolderPath || isDuplicateName">
            Confirm
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>

export default {
  data() {
    return {
      showAddDialog: false,
      newFolderName: "",
      newFolderPath: "",
      activeTabId: null,
      activePlayFilePath: null,
      tabs: [],
    };
  },
  computed: {
    activeTab() {
      return this.tabs.find((t) => t.id === this.activeTabId);
    },
    isDuplicateName() {
      return this.tabs.some((t) => t.name === this.newFolderName.trim());
    },
  },
  methods: {
    addTab() {
      const name = this.newFolderName.trim();
      if (!name || this.tabs.some(t => t.name === name)) return;

      const newTab = {
        id: Date.now(),
        name: name,
        path: this.newFolderPath,
        currentPath: this.newFolderPath,
        files: [], // Will be populated by plugin
      };
      this.tabs.push(newTab);
      this.activeTabId = newTab.id;
      this.showAddDialog = false;
      this.newFolderName = "";
      this.newFolderPath = "";
      
      // Request file list for this new tab
      window.iina?.postMessage("get-files", { path: newTab.path, currentPath: newTab.currentPath, tabId: newTab.id });
      this.persistTabData();
    },
    tabClick(tab) {
      this.activeTabId = tab.id;
      if (!tab.files.length) {
        window.iina?.postMessage("get-files", { path: tab.path, currentPath: tab.currentPath, tabId: tab.id });
      }
    },
    chooseFolder() {
      window.iina?.postMessage("choose-folder");
    },
    removeTab(index) {
      const removedTab = this.tabs[index];
      this.tabs.splice(index, 1);
      if (this.activeTabId === removedTab.id) {
        if (this.tabs.length) {
          let activeTab = this.tabs[0];
          this.activeTabId = activeTab.id;
          window.iina?.postMessage("get-files", { path: activeTab.path, currentPath: activeTab.currentPath, tabId: activeTab.id });
        } else {
          this.activeTabId = null;
        }
      }
      this.persistTabData();
    },
    handleItemClick(item) {
      if (item.isDir) {
        const tab = this.activeTab;
        if (tab) {
          tab.currentPath = item.path;
          window.iina?.postMessage("get-files", { path: tab.path, currentPath: tab.currentPath, tabId: tab.id });
        }
      } else {
        const tab = this.activeTab;
        if (tab) {
          window.iina?.postMessage("open-file", { path: item.path });
        }
      }
    },
    persistTabData() {
      localStorage.setItem("tabs", JSON.stringify(this.tabs.map(tab => {
        return {
          id: tab.id,
          name: tab.name,
          path: tab.path,
          currentPath: tab.path,
          files: []
        }
      })));
    },
    loadTabData() {
      this.tabs = JSON.parse(localStorage.getItem("tabs")) || [];
      if (this.activeTabId == null && this.tabs.length) {
        this.tabClick(this.tabs[0]);
      }
    },
  },
  mounted() {
    this.loadTabData();
    if (window.iina) {
      window.iina.onMessage("selected-folder", (path) => {
        this.newFolderPath = path;
        if (!this.newFolderName.trim()) {
          const folderName = path.split("/").pop() || "New Folder";
          let uniqueName = folderName;
          let counter = 1;
          while (this.tabs.some(t => t.name === uniqueName)) {
            uniqueName = `${folderName} (${counter++})`;
          }
          this.newFolderName = uniqueName;
        }
      });
      window.iina.onMessage("files-list", (data) => {
        const tab = this.tabs.find((t) => t.id === data.tabId);
        if (tab) {  
          tab.files = data.files;
        }
      });
      window.iina.onMessage("playing-file", (data) => {
        if (data.startsWith("file://")) {
          this.activePlayFilePath = data.substring(7);
        }
      });
    }
  },
};
</script>

<style lang="scss">
.app-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  color: #ddd;
}

.header {
  display: flex;
  align-items: center;
  padding: 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  background: transparent;
}

.add-btn {
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.6);
  color: #ffffff;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 10px;
  flex-shrink: 0;
  transition: all 0.2s;

  &:hover {
    background: rgba(255, 255, 255, 0.08);
  }
}

.tabs-wrapper {
  display: flex;
  overflow-x: auto;
  gap: 6px;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
}

.tab-item {
  padding: 4px 10px;
  background: transparent;
  border: 1px solid rgba(255, 255, 255, 0.35);
  border-radius: 6px;
  white-space: nowrap;
  cursor: pointer;
  display: flex;
  align-items: center;
  position: relative;
  font-size: 12px;
  color: #ddd;
  transition: all 0.2s;

  &.active {
    background: transparent;
    border-color: rgba(255, 255, 255, 0.9);
    color: #fff;
  }

  &:hover {
    background: rgba(255, 255, 255, 0.06);
  }

  .close-btn {
    margin-left: 6px;
    opacity: 0;
    transition: opacity 0.2s;
    font-size: 14px;
  }

  &:hover .close-btn {
    opacity: 1;
  }
}

.content {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  padding: 4px;
  font-size: 11px;
  color: #888;
  border-bottom: 1px solid #333;

  .back-btn {
    background: #444;
    border: none;
    color: #eee;
    padding: 2px 6px;
    border-radius: 4px;
    cursor: pointer;
    &:hover {
      background: #555;
    }
  }

  .current-path {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.file-item {
  display: flex;
  align-items: center;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;

  &.active {
    background: #007aff;
  }

  &:hover {
    background: rgba(255, 255, 255, 0.1);
  }

  .file-icon {
    margin-right: 8px;
    font-size: 16px;
  }

  .file-name {
    color: white;
    font-size: 13px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.empty-state {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  color: #888;
}

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 100;
}

.modal-content {
  background: #2c2c2c;
  padding: 16px;
  border-radius: 8px;
  width: 280px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);

  h3 {
    margin-top: 0;
    font-size: 16px;
    margin-bottom: 16px;
  }
}

.form-group {
  margin-bottom: 12px;
  label {
    display: block;
    font-size: 12px;
    margin-bottom: 4px;
    color: #aaa;
  }
  input {
    width: 100%;
    background: #1e1e1e;
    border: 1px solid #444;
    color: white;
    padding: 6px 8px;
    border-radius: 4px;
    outline: none;
    font-size: 13px;
  }
  .error-msg {
    color: #ff4d4f;
    font-size: 11px;
    margin-top: 4px;
    display: block;
  }
}

.path-select-group {
  display: flex;
  gap: 8px;
  input {
    flex: 1;
    cursor: default;
  }
  button {
    background: #444;
    border: none;
    color: white;
    padding: 0 12px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 12px;
    white-space: nowrap;
    &:hover {
      background: #555;
    }
  }
}

.path-input-group {
  display: flex;
  gap: 4px;
  button {
    background: #444;
    border: none;
    color: white;
    padding: 0 10px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 12px;
  }
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;

  button {
    background: transparent;
    border: 1px solid #444;
    color: #ccc;
    padding: 6px 12px;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;

    &.primary {
      background: #007aff;
      border-color: #007aff;
      color: white;

      &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
    }
  }
}
</style>
