export async function logActivity(connection, userId, activity_type, description, metadata = {}) {
  try {
    const [result] = await connection.execute(
      `INSERT INTO activity_history 
       (user_id, activity_type, description, metadata, created_at) 
       VALUES (?, ?, ?, ?, NOW())`,
      [userId, activity_type, description, JSON.stringify(metadata)]
    );
    return result.insertId;
  } catch (err) {
    console.error('Failed to log activity:', err.message);
  }
}