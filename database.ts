import * as SQLite from 'expo-sqlite';

// Open or automatically instantiate the local Android device SQLite database file
const db = SQLite.openDatabaseSync('agri_field_data.db');

export interface FarmerRecord {
  id?: number;
  farmer_name: string;
  national_id: string;
  county: string;
  crop_type: string;
  livestock_count: number;
  latitude: number;
  longitude: number;
  image_uri?: string;          // Stores local device file storage URI path for the photo
  ai_diagnosis?: string;       // Stores the generated disease/pest name vector
  agrochemical_solution?: string; // Stores target localized chemical treatment metrics
  sync_status: 'PENDING' | 'SYNCED';
  timestamp: string;
}

/**
 * Initializes and builds structural tables if they do not exist inside device memory storage
 */
export const initDatabase = (): void => {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS field_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farmer_name TEXT NOT NULL,
      national_id TEXT NOT NULL,
      county TEXT NOT NULL,
      crop_type TEXT,
      livestock_count INTEGER DEFAULT 0,
      latitude REAL,
      longitude REAL,
      image_uri TEXT,
      ai_diagnosis TEXT,
      agrochemical_solution TEXT,
      sync_status TEXT DEFAULT 'PENDING',
      timestamp TEXT NOT NULL
    );
  `);
  console.log("Local SQL database schema upgraded with AI modules successfully.");
};

/**
 * Safely writes a captured field operational record to the offline device memory queue
 */
export const saveRecordOffline = (record: Omit<FarmerRecord, 'sync_status' | 'timestamp'>): void => {
  const timestamp = new Date().toISOString();
  db.runSync(
    `INSERT INTO field_records (
      farmer_name, national_id, county, crop_type, livestock_count, 
      latitude, longitude, image_uri, ai_diagnosis, agrochemical_solution, sync_status, timestamp
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', ?);`,
    [
      record.farmer_name, record.national_id, record.county, record.crop_type, record.livestock_count, 
      record.latitude, record.longitude, record.image_uri || null, record.ai_diagnosis || null, record.agrochemical_solution || null, timestamp
    ]
  );
};

/**
 * Retrieves all data points currently waiting for automated cloud ERP synchronization
 */
export const getPendingRecords = (): FarmerRecord[] => {
  return db.getAllSync<FarmerRecord>("SELECT * FROM field_records WHERE sync_status = 'PENDING';");
};

/**
 * Updates individual records to synced state upon a successful central API connection handshake
 */
export const markAsSynced = (id: number): void => {
  db.runSync("UPDATE field_records SET sync_status = 'SYNCED' WHERE id = ?;", [id]);
};