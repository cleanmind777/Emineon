import { createTestUser, cleanupTestData } from '../helpers/test-user';

async function globalSetup() {
  console.log('🔧 Setting up test environment...');
  
  // Clean up any existing test data
  await cleanupTestData();
  
  // Create fresh test user and related data
  const testData = await createTestUser();
  
  console.log('✅ Test user created:', testData.user.email);
  console.log('✅ Test client created:', testData.client.name);
  console.log('✅ Test project created:', testData.project.name);
  
  // Store test data for use in tests
  process.env.TEST_USER_ID = testData.user.id;
  process.env.TEST_CLIENT_ID = testData.client.id;
  process.env.TEST_PROJECT_ID = testData.project.id;
  
  return async () => {
    console.log('🧹 Cleaning up test data...');
    await cleanupTestData();
  };
}

export default globalSetup;
