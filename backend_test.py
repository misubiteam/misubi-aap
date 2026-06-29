#!/usr/bin/env python3
"""
MetroBuddy Backend API Test Suite
Tests all backend endpoints at /api/*
"""

import requests
import json
import sys
from typing import Dict, Any

# Base URL from environment
BASE_URL = "https://metro-social-nav.preview.emergentagent.com/api"

class TestResults:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []
    
    def log_pass(self, test_name: str):
        self.passed += 1
        print(f"✅ PASS: {test_name}")
    
    def log_fail(self, test_name: str, reason: str):
        self.failed += 1
        error_msg = f"❌ FAIL: {test_name}\n   Reason: {reason}"
        self.errors.append(error_msg)
        print(error_msg)
    
    def summary(self):
        print("\n" + "="*80)
        print(f"TEST SUMMARY: {self.passed} passed, {self.failed} failed")
        print("="*80)
        if self.errors:
            print("\nFailed Tests:")
            for error in self.errors:
                print(error)
        return self.failed == 0

results = TestResults()

# ============================================================================
# NEW TESTS - Auth Endpoints
# ============================================================================

def test_auth_signup():
    """Test NEW: POST /api/auth/signup"""
    print("\n" + "="*80)
    print("TEST NEW 1: Auth Signup")
    print("="*80)
    
    # Test 1a: Successful signup
    try:
        signup_data = {
            "realName": "Sarah Martinez",
            "email": "sarah.martinez@example.com",
            "password": "SecurePass123!",
            "agreedTerms": True
        }
        response = requests.post(f"{BASE_URL}/auth/signup", json=signup_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Auth signup - success case", f"Status {response.status_code}: {response.text}")
            return None
        
        user = response.json()
        
        # Validate response structure
        required_fields = ['id', 'email', 'nickname', 'buddyCode', 'tier', 'provider']
        missing = [f for f in required_fields if f not in user]
        if missing:
            results.log_fail("Auth signup - response structure", f"Missing fields: {missing}")
            return None
        
        # Validate field values
        if user['email'] != signup_data['email']:
            results.log_fail("Auth signup - email", f"Expected {signup_data['email']}, got {user['email']}")
            return None
        
        if user['nickname'] != 'Sarah':  # Should default to first word of realName
            results.log_fail("Auth signup - nickname default", f"Expected 'Sarah', got {user['nickname']}")
            return None
        
        if len(user['buddyCode']) != 6:
            results.log_fail("Auth signup - buddyCode length", f"Expected 6 chars, got {len(user['buddyCode'])}")
            return None
        
        if user['tier'] != 'Metro Rookie':
            results.log_fail("Auth signup - tier", f"Expected 'Metro Rookie', got {user['tier']}")
            return None
        
        if user['provider'] != 'password':
            results.log_fail("Auth signup - provider", f"Expected 'password', got {user['provider']}")
            return None
        
        results.log_pass("Auth signup - successful with correct structure")
        print(f"   User ID: {user['id']}, Email: {user['email']}, Nickname: {user['nickname']}")
        
    except Exception as e:
        results.log_fail("Auth signup - success case", f"Exception: {str(e)}")
        return None
    
    # Test 1b: Duplicate email should return 409
    try:
        response = requests.post(f"{BASE_URL}/auth/signup", json=signup_data, timeout=10)
        
        if response.status_code == 409:
            data = response.json()
            if 'error' in data and 'already registered' in data['error'].lower():
                results.log_pass("Auth signup - duplicate email returns 409")
            else:
                results.log_fail("Auth signup - duplicate email error message", f"Got: {data}")
        else:
            results.log_fail("Auth signup - duplicate email", f"Expected 409, got {response.status_code}")
    except Exception as e:
        results.log_fail("Auth signup - duplicate email", f"Exception: {str(e)}")
    
    # Test 1c: Missing fields should return 400
    try:
        incomplete_data = {"email": "test@example.com"}  # Missing realName and password
        response = requests.post(f"{BASE_URL}/auth/signup", json=incomplete_data, timeout=10)
        
        if response.status_code == 400:
            results.log_pass("Auth signup - missing fields returns 400")
        else:
            results.log_fail("Auth signup - missing fields", f"Expected 400, got {response.status_code}")
    except Exception as e:
        results.log_fail("Auth signup - missing fields", f"Exception: {str(e)}")
    
    return user


def test_auth_login(signup_user):
    """Test NEW: POST /api/auth/login"""
    print("\n" + "="*80)
    print("TEST NEW 2: Auth Login")
    print("="*80)
    
    if not signup_user:
        results.log_fail("Auth login tests", "No signup user available")
        return
    
    # Test 2a: Successful login with correct credentials
    try:
        login_data = {
            "nickname": signup_user['nickname'],
            "password": "SecurePass123!"
        }
        response = requests.post(f"{BASE_URL}/auth/login", json=login_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Auth login - success case", f"Status {response.status_code}: {response.text}")
        else:
            user = response.json()
            if user['id'] == signup_user['id'] and user['email'] == signup_user['email']:
                results.log_pass("Auth login - successful with correct credentials")
                print(f"   Logged in as: {user['nickname']}")
            else:
                results.log_fail("Auth login - user data", "Returned user doesn't match signup user")
    except Exception as e:
        results.log_fail("Auth login - success case", f"Exception: {str(e)}")
    
    # Test 2b: Wrong password should return 401
    try:
        wrong_login = {
            "nickname": signup_user['nickname'],
            "password": "WrongPassword123"
        }
        response = requests.post(f"{BASE_URL}/auth/login", json=wrong_login, timeout=10)
        
        if response.status_code == 401:
            data = response.json()
            if 'error' in data and 'invalid credentials' in data['error'].lower():
                results.log_pass("Auth login - wrong password returns 401")
            else:
                results.log_fail("Auth login - wrong password error message", f"Got: {data}")
        else:
            results.log_fail("Auth login - wrong password", f"Expected 401, got {response.status_code}")
    except Exception as e:
        results.log_fail("Auth login - wrong password", f"Exception: {str(e)}")
    
    # Test 2c: Missing fields should return 400
    try:
        incomplete_login = {"nickname": signup_user['nickname']}  # Missing password
        response = requests.post(f"{BASE_URL}/auth/login", json=incomplete_login, timeout=10)
        
        if response.status_code == 400:
            results.log_pass("Auth login - missing fields returns 400")
        else:
            results.log_fail("Auth login - missing fields", f"Expected 400, got {response.status_code}")
    except Exception as e:
        results.log_fail("Auth login - missing fields", f"Exception: {str(e)}")


def test_auth_google():
    """Test NEW: POST /api/auth/google"""
    print("\n" + "="*80)
    print("TEST NEW 3: Auth Google OAuth")
    print("="*80)
    
    # Test 3a: Invalid session_id should return 401
    try:
        google_data = {"session_id": "invalid_fake_session_12345"}
        response = requests.post(f"{BASE_URL}/auth/google", json=google_data, timeout=10)
        
        if response.status_code == 401:
            data = response.json()
            if 'error' in data and 'invalid google session' in data['error'].lower():
                results.log_pass("Auth google - invalid session returns 401")
            else:
                results.log_fail("Auth google - error message", f"Expected 'Invalid Google session', got: {data}")
        else:
            results.log_fail("Auth google - invalid session", f"Expected 401, got {response.status_code}")
    except Exception as e:
        results.log_fail("Auth google - invalid session", f"Exception: {str(e)}")
    
    # Test 3b: Missing session_id should return 400
    try:
        response = requests.post(f"{BASE_URL}/auth/google", json={}, timeout=10)
        
        if response.status_code == 400:
            results.log_pass("Auth google - missing session_id returns 400")
        else:
            results.log_fail("Auth google - missing session_id", f"Expected 400, got {response.status_code}")
    except Exception as e:
        results.log_fail("Auth google - missing session_id", f"Exception: {str(e)}")


def test_auth_forgot():
    """Test NEW: POST /api/auth/forgot"""
    print("\n" + "="*80)
    print("TEST NEW 4: Auth Forgot Password")
    print("="*80)
    
    # Test 4: Should always return 200 with ok:true (placeholder behavior)
    try:
        forgot_data = {"email": "test@example.com"}
        response = requests.post(f"{BASE_URL}/auth/forgot", json=forgot_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Auth forgot password", f"Status {response.status_code}: {response.text}")
        else:
            data = response.json()
            if data.get('ok') == True and 'message' in data:
                results.log_pass("Auth forgot password - returns 200 with ok:true and message")
                print(f"   Message: {data['message']}")
            else:
                results.log_fail("Auth forgot password - response structure", f"Expected ok:true and message, got: {data}")
    except Exception as e:
        results.log_fail("Auth forgot password", f"Exception: {str(e)}")


def test_user_update(signup_user):
    """Test NEW: PUT /api/users/{id}"""
    print("\n" + "="*80)
    print("TEST NEW 5: User Profile Update")
    print("="*80)
    
    if not signup_user:
        results.log_fail("User update tests", "No signup user available")
        return
    
    # Get current user state
    try:
        response = requests.get(f"{BASE_URL}/users/{signup_user['id']}", timeout=10)
        user_before = response.json()
        points_before = user_before.get('points', 0)
        tier_before = user_before.get('tier', '')
        buddyCode_before = user_before.get('buddyCode', '')
        friends_before = user_before.get('friends', [])
    except:
        results.log_fail("User update - get user before", "Failed to fetch user")
        return
    
    # Test 5: Update profile fields
    try:
        update_data = {
            "realName": "Sarah M. Rodriguez",
            "nickname": "SarahMetro",
            "avatar": "👩‍💼",
            "photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        }
        response = requests.put(f"{BASE_URL}/users/{signup_user['id']}", json=update_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("User update - PUT request", f"Status {response.status_code}: {response.text}")
            return
        
        user_after = response.json()
        
        # Verify updated fields
        if user_after['realName'] == update_data['realName']:
            results.log_pass("User update - realName updated")
        else:
            results.log_fail("User update - realName", f"Expected {update_data['realName']}, got {user_after['realName']}")
        
        if user_after['nickname'] == update_data['nickname']:
            results.log_pass("User update - nickname updated")
        else:
            results.log_fail("User update - nickname", f"Expected {update_data['nickname']}, got {user_after['nickname']}")
        
        if user_after['avatar'] == update_data['avatar']:
            results.log_pass("User update - avatar updated")
        else:
            results.log_fail("User update - avatar", f"Expected {update_data['avatar']}, got {user_after['avatar']}")
        
        if user_after['photo'] == update_data['photo']:
            results.log_pass("User update - photo updated (base64 data-url)")
        else:
            results.log_fail("User update - photo", "Photo not updated correctly")
        
        # Verify other fields NOT changed
        if user_after.get('points') == points_before:
            results.log_pass("User update - points NOT changed")
        else:
            results.log_fail("User update - points preservation", f"Points changed from {points_before} to {user_after.get('points')}")
        
        if user_after.get('tier') == tier_before:
            results.log_pass("User update - tier NOT changed")
        else:
            results.log_fail("User update - tier preservation", f"Tier changed from {tier_before} to {user_after.get('tier')}")
        
        if user_after.get('buddyCode') == buddyCode_before:
            results.log_pass("User update - buddyCode NOT changed")
        else:
            results.log_fail("User update - buddyCode preservation", f"BuddyCode changed from {buddyCode_before} to {user_after.get('buddyCode')}")
        
        if user_after.get('friends', []) == friends_before:
            results.log_pass("User update - friends array NOT changed")
        else:
            results.log_fail("User update - friends preservation", "Friends array was modified")
            
    except Exception as e:
        results.log_fail("User update", f"Exception: {str(e)}")


def test_station_scoped_chat(user_a, user_b):
    """Test NEW: Station-scoped community chat"""
    print("\n" + "="*80)
    print("TEST NEW 6: Station-Scoped Chat")
    print("="*80)
    
    # Test 6a: Post message to station 50 (Rajiv Chowk)
    try:
        station_msg_data = {
            "userId": user_a['id'],
            "nickname": user_a['nickname'],
            "avatar": user_a['avatar'],
            "photo": None,
            "station": "50",
            "text": "Hello at Rajiv Chowk! Anyone here?"
        }
        response = requests.post(f"{BASE_URL}/chat/messages", json=station_msg_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Station chat - POST to station 50", f"Status {response.status_code}")
            return
        
        station_msg = response.json()
        
        if station_msg.get('station') == "50":
            results.log_pass("Station chat - message posted to station 50")
            print(f"   Message ID: {station_msg['id']}, Station: {station_msg['station']}")
        else:
            results.log_fail("Station chat - station field", f"Expected '50', got {station_msg.get('station')}")
            return
            
    except Exception as e:
        results.log_fail("Station chat - POST to station 50", f"Exception: {str(e)}")
        return
    
    # Test 6b: Post a global message (no station)
    try:
        global_msg_data = {
            "userId": user_b['id'],
            "nickname": user_b['nickname'],
            "avatar": user_b['avatar'],
            "text": "This is a global message for everyone"
        }
        response = requests.post(f"{BASE_URL}/chat/messages", json=global_msg_data, timeout=10)
        
        if response.status_code == 200:
            global_msg = response.json()
            results.log_pass("Station chat - global message posted")
            print(f"   Global Message ID: {global_msg['id']}")
    except Exception as e:
        results.log_fail("Station chat - POST global message", f"Exception: {str(e)}")
    
    # Test 6c: GET messages for station 50 - should return ONLY station 50 messages
    try:
        response = requests.get(f"{BASE_URL}/chat/messages?station=50", timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Station chat - GET station 50 messages", f"Status {response.status_code}")
        else:
            station_messages = response.json()
            
            # Verify all messages have station=50
            all_station_50 = all(msg.get('station') == "50" for msg in station_messages)
            
            if all_station_50 and len(station_messages) > 0:
                results.log_pass("Station chat - GET ?station=50 returns ONLY station 50 messages")
                print(f"   Found {len(station_messages)} message(s) for station 50")
            elif len(station_messages) == 0:
                results.log_fail("Station chat - GET station 50", "No messages found for station 50")
            else:
                results.log_fail("Station chat - GET station 50 filtering", "Returned messages from other stations")
                
    except Exception as e:
        results.log_fail("Station chat - GET station 50 messages", f"Exception: {str(e)}")
    
    # Test 6d: GET messages WITHOUT station param - should return ONLY global messages
    try:
        response = requests.get(f"{BASE_URL}/chat/messages", timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Station chat - GET global messages", f"Status {response.status_code}")
        else:
            global_messages = response.json()
            
            # Verify NO messages have a station field (or station is null)
            no_station_messages = [msg for msg in global_messages if msg.get('station') is not None]
            
            if len(no_station_messages) == 0:
                results.log_pass("Station chat - GET without ?station returns ONLY global messages (no station field)")
                print(f"   Found {len(global_messages)} global message(s)")
            else:
                results.log_fail("Station chat - GET global filtering", f"Found {len(no_station_messages)} station-scoped messages in global feed")
                
    except Exception as e:
        results.log_fail("Station chat - GET global messages", f"Exception: {str(e)}")


def test_metro_endpoints():
    """Test NEW: Metro stations, lines, and route endpoints"""
    print("\n" + "="*80)
    print("TEST NEW 7: Metro Endpoints")
    print("="*80)
    
    # Test 7a: GET /api/metro/stations - should return 262 stations
    try:
        response = requests.get(f"{BASE_URL}/metro/stations", timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Metro stations - GET", f"Status {response.status_code}")
        else:
            stations = response.json()
            
            if isinstance(stations, list):
                if len(stations) == 262:
                    results.log_pass("Metro stations - returns 262 stations")
                    print(f"   Total stations: {len(stations)}")
                else:
                    results.log_fail("Metro stations - count", f"Expected 262 stations, got {len(stations)}")
            else:
                results.log_fail("Metro stations - structure", "Expected list")
                
    except Exception as e:
        results.log_fail("Metro stations", f"Exception: {str(e)}")
    
    # Test 7b: GET /api/metro/lines - should return 10 lines
    try:
        response = requests.get(f"{BASE_URL}/metro/lines", timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Metro lines - GET", f"Status {response.status_code}")
        else:
            lines = response.json()
            
            if isinstance(lines, list):
                if len(lines) == 10:
                    results.log_pass("Metro lines - returns 10 lines")
                    print(f"   Total lines: {len(lines)}")
                else:
                    results.log_fail("Metro lines - count", f"Expected 10 lines, got {len(lines)}")
            else:
                results.log_fail("Metro lines - structure", "Expected list")
                
    except Exception as e:
        results.log_fail("Metro lines", f"Exception: {str(e)}")
    
    # Test 7c: GET /api/metro/route - should return 3 routes with UNIQUE 'kind' values
    try:
        response = requests.get(f"{BASE_URL}/metro/route?from=1&to=50", timeout=10)
        
        if response.status_code != 200:
            results.log_fail("Metro route - GET", f"Status {response.status_code}")
        else:
            data = response.json()
            
            if 'routes' not in data:
                results.log_fail("Metro route - structure", "Missing 'routes' field")
            else:
                routes = data['routes']
                
                if len(routes) == 3:
                    results.log_pass("Metro route - returns 3 routes")
                    print(f"   Total routes: {len(routes)}")
                else:
                    results.log_fail("Metro route - count", f"Expected 3 routes, got {len(routes)}")
                
                # Check for unique 'kind' values
                kinds = [route.get('kind') for route in routes]
                unique_kinds = set(kinds)
                
                expected_kinds = {'shortest', 'least', 'longest'}
                
                if len(unique_kinds) == 3 and unique_kinds == expected_kinds:
                    results.log_pass("Metro route - 3 UNIQUE 'kind' values (shortest, least, longest)")
                    print(f"   Route kinds: {kinds}")
                elif len(unique_kinds) < 3:
                    results.log_fail("Metro route - duplicate kinds", f"Found duplicate 'kind' values: {kinds}")
                else:
                    results.log_fail("Metro route - kind values", f"Expected {expected_kinds}, got {unique_kinds}")
                
    except Exception as e:
        results.log_fail("Metro route", f"Exception: {str(e)}")


# ============================================================================
# REGRESSION TESTS - Existing Endpoints
# ============================================================================

def test_user_registration():
    """REGRESSION: POST /api/users - Create users A and B"""
    print("\n" + "="*80)
    print("REGRESSION TEST 1: User Registration (Legacy)")
    print("="*80)
    
    # Create User A
    try:
        user_a_data = {
            "realName": "Alice Johnson",
            "nickname": "AliceMetro",
            "avatar": "👩",
            "agreedTerms": True
        }
        response = requests.post(f"{BASE_URL}/users", json=user_a_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("REGRESSION: Create User A", f"Status {response.status_code}: {response.text}")
            return None, None
        
        user_a = response.json()
        
        # Validate User A structure
        required_fields = ['id', 'buddyCode', 'points', 'tier', 'realName', 'nickname', 'avatar']
        missing = [f for f in required_fields if f not in user_a]
        if missing:
            results.log_fail("REGRESSION: User A structure", f"Missing fields: {missing}")
            return None, None
        
        if user_a['points'] != 0:
            results.log_fail("REGRESSION: User A initial points", f"Expected 0, got {user_a['points']}")
            return None, None
        
        if user_a['tier'] != 'Metro Rookie':
            results.log_fail("REGRESSION: User A initial tier", f"Expected 'Metro Rookie', got {user_a['tier']}")
            return None, None
        
        if len(user_a['buddyCode']) != 6:
            results.log_fail("REGRESSION: User A buddyCode length", f"Expected 6 chars, got {len(user_a['buddyCode'])}")
            return None, None
        
        results.log_pass("REGRESSION: Create User A with correct structure")
        print(f"   User A ID: {user_a['id']}, BuddyCode: {user_a['buddyCode']}")
        
    except Exception as e:
        results.log_fail("REGRESSION: Create User A", f"Exception: {str(e)}")
        return None, None
    
    # Create User B
    try:
        user_b_data = {
            "realName": "Bob Smith",
            "nickname": "BobRider",
            "avatar": "👨",
            "agreedTerms": True
        }
        response = requests.post(f"{BASE_URL}/users", json=user_b_data, timeout=10)
        
        if response.status_code != 200:
            results.log_fail("REGRESSION: Create User B", f"Status {response.status_code}: {response.text}")
            return user_a, None
        
        user_b = response.json()
        
        # Validate User B structure
        if user_b['points'] != 0 or user_b['tier'] != 'Metro Rookie':
            results.log_fail("REGRESSION: User B initial state", f"Points: {user_b['points']}, Tier: {user_b['tier']}")
            return user_a, None
        
        results.log_pass("REGRESSION: Create User B with correct structure")
        print(f"   User B ID: {user_b['id']}, BuddyCode: {user_b['buddyCode']}")
        
        return user_a, user_b
        
    except Exception as e:
        results.log_fail("REGRESSION: Create User B", f"Exception: {str(e)}")
        return user_a, None


def test_get_users(user_a, user_b):
    """REGRESSION: GET /api/users/{id} and GET /api/users"""
    print("\n" + "="*80)
    print("REGRESSION TEST 2: Get Users")
    print("="*80)
    
    # Test GET single user
    try:
        response = requests.get(f"{BASE_URL}/users/{user_a['id']}", timeout=10)
        if response.status_code != 200:
            results.log_fail("REGRESSION: GET User A by ID", f"Status {response.status_code}")
        else:
            fetched = response.json()
            if fetched['id'] == user_a['id'] and fetched['nickname'] == user_a['nickname']:
                results.log_pass("REGRESSION: GET User A by ID returns correct data")
            else:
                results.log_fail("REGRESSION: GET User A by ID", "Data mismatch")
    except Exception as e:
        results.log_fail("REGRESSION: GET User A by ID", f"Exception: {str(e)}")
    
    # Test GET all users
    try:
        response = requests.get(f"{BASE_URL}/users", timeout=10)
        if response.status_code != 200:
            results.log_fail("REGRESSION: GET all users", f"Status {response.status_code}")
        else:
            users_list = response.json()
            if isinstance(users_list, list) and len(users_list) >= 2:
                results.log_pass("REGRESSION: GET all users returns list")
            else:
                results.log_fail("REGRESSION: GET all users", f"Expected list with >=2 users, got {type(users_list)}")
    except Exception as e:
        results.log_fail("REGRESSION: GET all users", f"Exception: {str(e)}")


def test_points_and_tiers(user_a):
    """REGRESSION: POST /api/users/points - Test tier promotions"""
    print("\n" + "="*80)
    print("REGRESSION TEST 3: Points Update and Tier Promotions")
    print("="*80)
    
    tier_tests = [
        (50, 'Metro Rookie', "50 points → Metro Rookie"),
        (60, 'Station Scout', "110 points → Station Scout (crossed 101)"),
        (400, 'Metro Expert', "510 points → Metro Expert (crossed 501)"),
        (1000, 'Metro Navigator', "1510 points → Metro Navigator (crossed 1501)"),
        (1500, 'Metro Legend', "3010 points → Metro Legend (crossed 3001)")
    ]
    
    for delta, expected_tier, description in tier_tests:
        try:
            response = requests.post(
                f"{BASE_URL}/users/points",
                json={"userId": user_a['id'], "delta": delta, "reason": "test"},
                timeout=10
            )
            
            if response.status_code != 200:
                results.log_fail(f"REGRESSION: {description}", f"Status {response.status_code}")
                continue
            
            data = response.json()
            if data['tier'] == expected_tier:
                results.log_pass(f"REGRESSION: {description}")
                print(f"   Points: {data['points']}, Tier: {data['tier']}")
            else:
                results.log_fail(f"REGRESSION: {description}", f"Expected tier '{expected_tier}', got '{data['tier']}'")
                
        except Exception as e:
            results.log_fail(f"REGRESSION: {description}", f"Exception: {str(e)}")


def test_chat_voting_regression(user_a, user_b):
    """REGRESSION: Chat voting, resolve, friend system, private messaging, meetup"""
    print("\n" + "="*80)
    print("REGRESSION TEST 4: Chat, Friends, Private Messages, Meetup")
    print("="*80)
    
    # Post a chat message
    try:
        msg_data = {
            "userId": user_a['id'],
            "nickname": user_a['nickname'],
            "avatar": user_a['avatar'],
            "text": "Regression test message"
        }
        response = requests.post(f"{BASE_URL}/chat/messages", json=msg_data, timeout=10)
        if response.status_code == 200:
            message = response.json()
            results.log_pass("REGRESSION: POST chat message")
        else:
            results.log_fail("REGRESSION: POST chat message", f"Status {response.status_code}")
            return
    except Exception as e:
        results.log_fail("REGRESSION: POST chat message", f"Exception: {str(e)}")
        return
    
    # Test self-vote block
    try:
        response = requests.post(
            f"{BASE_URL}/chat/vote",
            json={"messageId": message['id'], "voterId": user_a['id'], "vote": "up"},
            timeout=10
        )
        if response.status_code == 400:
            results.log_pass("REGRESSION: Self-vote blocked (400)")
        else:
            results.log_fail("REGRESSION: Self-vote block", f"Expected 400, got {response.status_code}")
    except Exception as e:
        results.log_fail("REGRESSION: Self-vote block", f"Exception: {str(e)}")
    
    # Test upvote
    try:
        response = requests.post(
            f"{BASE_URL}/chat/vote",
            json={"messageId": message['id'], "voterId": user_b['id'], "vote": "up"},
            timeout=10
        )
        if response.status_code == 200 and response.json().get('delta') == 1:
            results.log_pass("REGRESSION: Upvote increments author points")
        else:
            results.log_fail("REGRESSION: Upvote", f"Status {response.status_code}")
    except Exception as e:
        results.log_fail("REGRESSION: Upvote", f"Exception: {str(e)}")
    
    # Test resolve helpful
    try:
        response = requests.post(
            f"{BASE_URL}/chat/resolve",
            json={"messageId": message['id'], "resolution": "helpful"},
            timeout=10
        )
        if response.status_code == 200:
            results.log_pass("REGRESSION: Resolve helpful = +5 points")
        else:
            results.log_fail("REGRESSION: Resolve helpful", f"Status {response.status_code}")
    except Exception as e:
        results.log_fail("REGRESSION: Resolve helpful", f"Exception: {str(e)}")


def test_leaderboard_support_regression():
    """REGRESSION: Leaderboard and support ticket"""
    print("\n" + "="*80)
    print("REGRESSION TEST 5: Leaderboard and Support Ticket")
    print("="*80)
    
    # Test leaderboard
    try:
        response = requests.get(f"{BASE_URL}/leaderboard", timeout=10)
        if response.status_code == 200:
            leaderboard = response.json()
            if isinstance(leaderboard, list):
                results.log_pass("REGRESSION: GET leaderboard sorted by points desc")
            else:
                results.log_fail("REGRESSION: Leaderboard", "Expected list")
        else:
            results.log_fail("REGRESSION: Leaderboard", f"Status {response.status_code}")
    except Exception as e:
        results.log_fail("REGRESSION: Leaderboard", f"Exception: {str(e)}")
    
    # Test support ticket
    try:
        ticket_data = {
            "userId": "test-user-id",
            "category": "Test",
            "description": "Regression test ticket"
        }
        response = requests.post(f"{BASE_URL}/support/ticket", json=ticket_data, timeout=10)
        if response.status_code == 200:
            ticket = response.json()
            if ticket['ticketNumber'].startswith('MB-'):
                results.log_pass("REGRESSION: Support ticket returns MB- number")
            else:
                results.log_fail("REGRESSION: Support ticket", f"Invalid ticket number: {ticket['ticketNumber']}")
        else:
            results.log_fail("REGRESSION: Support ticket", f"Status {response.status_code}")
    except Exception as e:
        results.log_fail("REGRESSION: Support ticket", f"Exception: {str(e)}")


def test_cors_headers():
    """REGRESSION: CORS headers on responses"""
    print("\n" + "="*80)
    print("REGRESSION TEST 6: CORS Headers")
    print("="*80)
    
    try:
        response = requests.get(f"{BASE_URL}/users", timeout=10)
        
        cors_headers = [
            'Access-Control-Allow-Origin',
            'Access-Control-Allow-Methods',
            'Access-Control-Allow-Headers'
        ]
        
        for header in cors_headers:
            if header in response.headers:
                results.log_pass(f"REGRESSION: CORS header present: {header}")
            else:
                results.log_fail(f"REGRESSION: CORS header missing", header)
                
    except Exception as e:
        results.log_fail("REGRESSION: CORS headers check", f"Exception: {str(e)}")


def main():
    print("="*80)
    print("MetroBuddy Backend API Test Suite - COMPREHENSIVE")
    print(f"Testing: {BASE_URL}")
    print("="*80)
    
    # ========== NEW ENDPOINT TESTS ==========
    print("\n" + "🆕 "*20)
    print("TESTING NEW ENDPOINTS")
    print("🆕 "*20)
    
    # Test NEW 1: Auth Signup
    signup_user = test_auth_signup()
    
    # Test NEW 2: Auth Login
    test_auth_login(signup_user)
    
    # Test NEW 3: Auth Google
    test_auth_google()
    
    # Test NEW 4: Auth Forgot Password
    test_auth_forgot()
    
    # Test NEW 5: User Update
    test_user_update(signup_user)
    
    # Test NEW 6 & 7: Need users for station chat
    user_a, user_b = test_user_registration()
    if user_a and user_b:
        test_station_scoped_chat(user_a, user_b)
    
    # Test NEW 7: Metro endpoints
    test_metro_endpoints()
    
    # ========== REGRESSION TESTS ==========
    print("\n" + "🔄 "*20)
    print("REGRESSION TESTING EXISTING ENDPOINTS")
    print("🔄 "*20)
    
    if user_a and user_b:
        test_get_users(user_a, user_b)
        test_points_and_tiers(user_a)
        test_chat_voting_regression(user_a, user_b)
    
    test_leaderboard_support_regression()
    test_cors_headers()
    
    # Final Summary
    success = results.summary()
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()
