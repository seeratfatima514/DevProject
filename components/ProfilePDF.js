'use client'; // Client-side only

import React from 'react';
import { Document, Page, Text, View, Image, StyleSheet } from '@react-pdf/renderer';

const styles = StyleSheet.create({
  page: { padding: 30, fontSize: 12 },
  title: { fontSize: 18, marginBottom: 10 },
  section: { marginBottom: 10 },
  image: { width: 100, height: 100, marginBottom: 10 },
});

const ProfilePDF = ({ user }) => (
  <Document>
    <Page size="A4" style={styles.page}>
      <Text style={styles.title}>My Profile - Mobile Bio Lab</Text>
      <View style={styles.section}>
        <Text>Name: {user.firstName} {user.lastName}</Text>
      </View>
      <View style={styles.section}>
        <Text>VU ID: {user.vuId}</Text>
      </View>
      <View style={styles.section}>
        <Text>Email: {user.email}</Text>
      </View>
      <View style={styles.section}>
        <Text>Mobile: {user.mobile}</Text>
      </View>
      <View style={styles.section}>
        <Text>Role: {user.role}</Text>
      </View>
      <View style={styles.section}>
        <Text>City: {user.city}</Text>
      </View>
      {user.profilePic ? (
        <View style={styles.section}>
          <Text>Profile Picture:</Text>
          <Image src={user.profilePic} style={styles.image} />
        </View>
      ) : (
        <Text style={styles.section}>No Profile Picture</Text>
      )}
    </Page>
  </Document>
);

export default ProfilePDF;