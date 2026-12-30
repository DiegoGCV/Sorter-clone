import type { RegexRule } from '../types';
import { DEFAULT_RULE, formatLabel } from './labelFormatter';

const IMAGE_EXTENSION_REGEX = /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i;

export function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXTENSION_REGEX.test(file.name);
}

interface EntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
}

interface FileEntryLike extends EntryLike {
  file: (success: (file: File) => void, error?: (err: unknown) => void) => void;
}

interface DirectoryReaderLike {
  readEntries: (success: (entries: EntryLike[]) => void, error?: (err: unknown) => void) => void;
}

interface DirectoryEntryLike extends EntryLike {
  createReader: () => DirectoryReaderLike;
}

interface ItemWithEntry {
  webkitGetAsEntry?: () => EntryLike | null;
}

function readAllDirectoryEntries(reader: DirectoryReaderLike): Promise<EntryLike[]> {
  return new Promise((resolve, reject) => {
    const collected: EntryLike[] = [];

    function readBatch() {
      reader.readEntries(
        (batch) => {
          if (batch.length === 0) {
            resolve(collected);
          } else {
            collected.push(...batch);
            readBatch();
          }
        },
        (err) => reject(err),
      );
    }

    readBatch();
  });
}

async function readEntryFiles(entry: EntryLike): Promise<File[]> {
  if (entry.isFile) {
    const fileEntry = entry as FileEntryLike;
    return new Promise((resolve, reject) => {
      fileEntry.file(
        (file) => resolve([file]),
        (err) => reject(err),
      );
    });
  }

  if (entry.isDirectory) {
    const dirEntry = entry as DirectoryEntryLike;
    const entries = await readAllDirectoryEntries(dirEntry.createReader());
    const nested = await Promise.all(entries.map((child) => readEntryFiles(child)));
    return nested.flat();
  }

  return [];
}

export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer,
): Promise<{ files: File[]; folderName: string | null }> {
  const items = Array.from(dataTransfer.items);
  const entries: EntryLike[] = [];

  for (const item of items) {
    const withEntry = item as unknown as ItemWithEntry;
    if (typeof withEntry.webkitGetAsEntry === 'function') {
      const entry = withEntry.webkitGetAsEntry();
      if (entry) entries.push(entry);
    }
  }

  if (entries.length === 0) {
    return {
      files: Array.from(dataTransfer.files),
      folderName: null,
    };
  }

  const firstDir = entries.find((entry) => entry.isDirectory);
  const fileGroups = await Promise.all(entries.map((entry) => readEntryFiles(entry)));
  return {
    files: fileGroups.flat(),
    folderName: firstDir ? firstDir.name : null,
  };
}

export interface ParsedUploadBundle {
  imageFiles: File[];
  detectedTitle: string | null;
  detectedRule: Partial<RegexRule> | null;
}

function getFolderNameFromRelativePath(files: File[]): string | null {
  for (const file of files) {
    const rel = file.webkitRelativePath;
    if (rel?.includes('/')) {
      const rootFolder = rel.split('/')[0]?.trim();
      if (rootFolder) return rootFolder;
    }
  }
  return null;
}

function parseRulePatch(raw: unknown): Partial<RegexRule> | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;
  const patch: Partial<RegexRule> = {};
  if (typeof obj.stripExtension === 'boolean') patch.stripExtension = obj.stripExtension;
  if (typeof obj.pattern === 'string') patch.pattern = obj.pattern;
  if (typeof obj.replacement === 'string') patch.replacement = obj.replacement;
  if (typeof obj.flags === 'string') patch.flags = obj.flags;
  if (typeof obj.titleCase === 'boolean') patch.titleCase = obj.titleCase;
  return Object.keys(patch).length > 0 ? patch : null;
}

export async function parseUploadBundle(
  files: File[],
  droppedFolderName: string | null = null,
): Promise<ParsedUploadBundle> {
  let detectedTitle: string | null = null;
  let detectedRule: Partial<RegexRule> | null = null;

  const sorterJsonFile = files.find((f) => f.name.toLowerCase() === 'sorter.json');
  if (sorterJsonFile) {
    try {
      const parsed: unknown = JSON.parse(await sorterJsonFile.text());
      if (typeof parsed === 'object' && parsed !== null) {
        const obj = parsed as Record<string, unknown>;
        if (typeof obj.title === 'string' && obj.title.trim()) {
          detectedTitle = obj.title.trim();
        }
        detectedRule = parseRulePatch(obj.rule);
      }
    } catch {
      // Ignore malformed sorter.json
    }
  }

  if (!detectedTitle) {
    const titleTxtFile = files.find((f) => f.name.toLowerCase() === 'title.txt');
    if (titleTxtFile) {
      try {
        const firstLine = (await titleTxtFile.text())
          .split(/\r?\n/)
          .map((line) => line.trim())
          .find((line) => line.length > 0);
        if (firstLine) detectedTitle = firstLine;
      } catch {
        // Ignore unreadable title.txt
      }
    }
  }

  if (!detectedTitle) {
    const rawFolder = droppedFolderName ?? getFolderNameFromRelativePath(files);
    if (rawFolder) {
      detectedTitle = formatLabel(rawFolder, DEFAULT_RULE).label;
    }
  }

  const imageFiles = files.filter(isImageFile).sort((a, b) => a.name.localeCompare(b.name));

  return {
    imageFiles,
    detectedTitle,
    detectedRule,
  };
}
