// 1. יצירת ישויות חדשות מסוג Store
CREATE (s1: Store {location: 'Bnei braq', owner: 'שמואל שמשוביץ'})
CREATE (s2: Store {location: 'Jerusalem', owner: 'Elisha'})

WITH s1, s2
MATCH (c: Costumer {name: 'Avi'})

// 3. יצירת קשרים המבטאים כתיבה או פירוש
CREATE (c)-[:IS_COSRUMER_OF]->(s1)
CREATE (c)-[:IS_COSRUMER_OF]->(s2);
